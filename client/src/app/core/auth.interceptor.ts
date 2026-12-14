import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, of, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { API_URL } from './config';

/** כתובות שלא צריכות טוקן (ואסור שיפעילו רענון טוקן) */
const PUBLIC_PATHS = ['/login', '/register', '/refresh'];

/**
 * 1. מוסיף "Authorization: Bearer <access token>" לכל בקשה לשרת.
 * 2. אם טוקן הגישה פג - קודם מקבל טוקן חדש בעזרת טוקן הרענון.
 * 3. אם השרת בכל זאת מחזיר 401 - מרענן פעם אחת ושולח שוב; אם גם זה נכשל - מעבר ל-/unauthorized.
 * 4. 403 - מעבר ל-/forbidden.
 */
@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(
    private auth: AuthService,
    private router: Router,
  ) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!req.url.startsWith(API_URL) || PUBLIC_PATHS.includes(req.url.slice(API_URL.length))) {
      return next.handle(req);
    }

    const send = (token: string | null) => next.handle(this.withToken(req, token));

    // לא שולחים בקשה שברור שתיכשל - קודם מרעננים את הטוקן
    const token$ =
      this.auth.hasValidAccessToken() || !this.auth.hasValidRefreshToken()
        ? of(this.auth.getAccessToken())
        : this.auth.refresh();

    return token$.pipe(
      switchMap(send),
      catchError((err: unknown) => {
        if (!(err instanceof HttpErrorResponse)) return throwError(() => err);

        if (err.status === 401) {
          if (!this.auth.hasValidRefreshToken()) {
            this.sessionExpired();
            return throwError(() => err);
          }
          // הטוקן נדחה (למשל פג בדיוק עכשיו) - מרעננים פעם אחת ושולחים שוב את הבקשה
          return this.auth.refresh().pipe(
            switchMap(send),
            catchError((retryErr: unknown) => {
              if (retryErr instanceof HttpErrorResponse && retryErr.status === 401) this.sessionExpired();
              return throwError(() => retryErr);
            }),
          );
        }

        if (err.status === 403) {
          this.router.navigate(['/forbidden']);
        }
        return throwError(() => err);
      }),
    );
  }

  private sessionExpired(): void {
    this.auth.clearSession();
    this.router.navigate(['/unauthorized']);
  }

  private withToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
    return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  }
}
