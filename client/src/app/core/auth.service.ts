import { Injectable, computed, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, finalize, map, shareReplay, tap, throwError } from 'rxjs';
import { API_URL } from './config';
import { decodeJwt, isTokenValid } from './jwt';
import { CurrentUser, Role, Task, TokenPayload, TokenResponse, User } from './models';

const ACCESS_KEY = 'access_token';
const REFRESH_KEY = 'refresh_token';

export type LogoutReason = 'idle' | 'expired';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _user = signal<CurrentUser | null>(this.userFromStorage());
  /** המשתמש המחובר (נקרא מתוך טוקן הגישה), או null */
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);

  /** רענון שכבר רץ - כך שבקשות במקביל חולקות קריאת /refresh אחת */
  private refreshInProgress$: Observable<string> | null = null;

  constructor(
    private http: HttpClient,
    private router: Router,
  ) {
    // יציאה (או כניסה) בלשונית אחרת - מעדכנים גם את הלשונית הזו
    window.addEventListener('storage', (event) => {
      if (event.key !== null && event.key !== ACCESS_KEY && event.key !== REFRESH_KEY) return;
      const user = this.userFromStorage();
      this._user.set(user);
      if (!user) this.router.navigate(['/login']);
    });
  }

  // ---------------- login / register / logout ----------------

  login(email: string, password: string): Observable<void> {
    return this.http
      .post<TokenResponse>(`${API_URL}/login`, { email, password })
      .pipe(
        tap((tokens) => this.saveTokens(tokens)),
        map(() => undefined),
      );
  }

  register(name: string, email: string, password: string): Observable<User> {
    return this.http.post<User>(`${API_URL}/register`, { name, email, password });
  }

  logout(reason?: LogoutReason): void {
    this.clearSession();
    this.router.navigate(['/login'], { queryParams: reason ? { reason } : {} });
  }

  /** מוחק את הטוקנים בלי לעבור דף */
  clearSession(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    this._user.set(null);
  }

  // ---------------- tokens ----------------

  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_KEY);
  }

  hasValidAccessToken(): boolean {
    return isTokenValid(decodeJwt<TokenPayload>(this.getAccessToken()));
  }

  hasValidRefreshToken(): boolean {
    return isTokenValid(decodeJwt<TokenPayload>(localStorage.getItem(REFRESH_KEY)), 0);
  }

  /** האם ההתחברות עדיין בתוקף? (טוקן הרענון עדיין יכול להביא טוקן גישה חדש) */
  isAuthenticated(): boolean {
    if (this._user() && this.hasValidRefreshToken()) return true;
    if (this._user()) this.clearSession(); // טוקן הרענון פג בינתיים
    return false;
  }

  /** מקבל טוקן גישה חדש בעזרת טוקן הרענון, ומחזיר את טוקן הגישה החדש. */
  refresh(): Observable<string> {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (!refreshToken) {
      return throwError(() => new HttpErrorResponse({ status: 401, statusText: 'No refresh token' }));
    }
    if (!this.refreshInProgress$) {
      this.refreshInProgress$ = this.http
        .post<TokenResponse>(`${API_URL}/refresh`, { refresh_token: refreshToken })
        .pipe(
          tap({
            next: (tokens) => this.saveTokens(tokens),
            error: (err: HttpErrorResponse) => {
              if (err.status === 401) this.clearSession(); // טוקן הרענון נדחה - ההתחברות הסתיימה
            },
          }),
          map((tokens) => tokens.access_token),
          finalize(() => (this.refreshInProgress$ = null)),
          shareReplay(1),
        );
    }
    return this.refreshInProgress$;
  }

  private saveTokens(tokens: TokenResponse): void {
    localStorage.setItem(ACCESS_KEY, tokens.access_token);
    localStorage.setItem(REFRESH_KEY, tokens.refresh_token);
    this._user.set(this.userFromStorage()); // ייתכן שהתפקיד השתנה בשרת
  }

  private userFromStorage(): CurrentUser | null {
    const payload = decodeJwt<TokenPayload>(localStorage.getItem(ACCESS_KEY));
    if (!payload?.role || !this.hasValidRefreshToken()) return null;
    return { id: Number(payload.sub), name: payload.name ?? '', role: payload.role };
  }

  // ---------------- permissions (לפי התפקיד שבטוקן) ----------------

  hasRole(...roles: Role[]): boolean {
    const role = this._user()?.role;
    return !!role && roles.includes(role);
  }

  /** אותם כללים כמו בשרת: מנהל - כל משימה, משתמש - רק שלו, מזכיר/ה - צפייה בלבד */
  canEditTask(task: Task): boolean {
    const user = this._user();
    if (!user) return false;
    return user.role === 'admin' || (user.role === 'user' && task.user_id === user.id);
  }

  canCreateTask(): boolean {
    return this.hasRole('admin', 'user');
  }

  canManageProjects(): boolean {
    return this.hasRole('admin');
  }

  canManageUsers(): boolean {
    return this.hasRole('admin');
  }
}
