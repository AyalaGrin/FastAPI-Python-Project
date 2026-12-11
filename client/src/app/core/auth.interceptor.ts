import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, of, switchMap, throwError } from 'rxjs';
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
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_URL) || PUBLIC_PATHS.includes(req.url.slice(API_URL.length))) {
    return next(req);
  }

  const auth = inject(AuthService);
  const router = inject(Router);

  const send = (token: string | null) => next(withToken(req, token));
  const sessionExpired = () => {
    auth.clearSession();
    router.navigate(['/unauthorized']);
  };

  // Don't send a request we already know will fail - refresh first
  const token$ =
    auth.hasValidAccessToken() || !auth.hasValidRefreshToken() ? of(auth.getAccessToken()) : auth.refresh();

  return token$.pipe(
    switchMap(send),
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) return throwError(() => err);

      if (err.status === 401) {
        if (!auth.hasValidRefreshToken()) {
          sessionExpired();
          return throwError(() => err);
        }
        // Token rejected (e.g. expired just now) -> refresh once and retry the request
        return auth.refresh().pipe(
          switchMap(send),
          catchError((retryErr: unknown) => {
            if (retryErr instanceof HttpErrorResponse && retryErr.status === 401) sessionExpired();
            return throwError(() => retryErr);
          }),
        );
      }

      if (err.status === 403) {
        router.navigate(['/forbidden']);
      }
      return throwError(() => err);
    }),
  );
};

function withToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}
