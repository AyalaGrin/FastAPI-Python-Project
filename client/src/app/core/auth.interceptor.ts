import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, of, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { API_URL } from './config';

/** Endpoints that don't need (and must not trigger) a token refresh */
const PUBLIC_PATHS = ['/login', '/register', '/refresh'];

/**
 * 1. Adds "Authorization: Bearer <access token>" to every API request.
 * 2. If the access token expired -> gets a new one with the refresh token first.
 * 3. If the server still answers 401 -> refresh once and retry; if that fails -> /unauthorized.
 * 4. 403 -> /forbidden.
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

    // Don't send a request we already know will fail - refresh first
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
          // Token rejected (e.g. expired just now) -> refresh once and retry the request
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
