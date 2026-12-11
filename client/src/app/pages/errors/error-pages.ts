import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

/** 404 - the address does not exist */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="error-page">
      <div class="error-code">404</div>
      <h1>הדף לא נמצא</h1>
      <p class="muted">הכתובת שביקשת אינה קיימת.</p>
      <a class="btn btn-primary" routerLink="/">חזרה לדף הבית</a>
    </div>
  `,
})
export class NotFoundPage {}

/** 403 - logged in, but the role is not allowed */
@Component({
  selector: 'app-forbidden',
  imports: [RouterLink],
  template: `
    <div class="error-page">
      <div class="error-code">403</div>
      <h1>אין הרשאה</h1>
      <p class="muted">אין לך הרשאה לצפות בדף זה או לבצע פעולה זו.</p>
      <a class="btn btn-primary" routerLink="/">חזרה לדף הבית</a>
    </div>
  `,
})
export class ForbiddenPage {}

/** 401 - not logged in / session expired. Goes to the login page automatically. */
@Component({
  selector: 'app-unauthorized',
  imports: [RouterLink],
  template: `
    <div class="error-page">
      <div class="error-code">401</div>
      <h1>נדרשת התחברות</h1>
      <p class="muted">תוקף ההתחברות פג או שלא התחברת. מעבר לדף הכניסה בעוד {{ seconds() }} שניות...</p>
      <a class="btn btn-primary" routerLink="/login" [queryParams]="{ reason: 'expired' }">לדף הכניסה</a>
    </div>
  `,
})
export class UnauthorizedPage {
  readonly seconds = signal(5);

  constructor() {
    const router = inject(Router);
    const timer = setInterval(() => {
      this.seconds.update((s) => s - 1);
      if (this.seconds() <= 0) {
        clearInterval(timer);
        router.navigate(['/login'], { queryParams: { reason: 'expired' } });
      }
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
