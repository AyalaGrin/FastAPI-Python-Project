import { Component, DestroyRef, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

/** 401 - לא מחובר או שההתחברות פגה. עובר אוטומטית לדף הכניסה. */
@Component({
  imports: [RouterLink],
  selector: 'app-unauthorized',
  styleUrl: './unauthorized.css',
  templateUrl: './unauthorized.html',
})
export class Unauthorized {
  readonly seconds = signal(5);

  constructor(router: Router, destroyRef: DestroyRef) {
    const timer = setInterval(() => {
      this.seconds.update((s) => s - 1);
      if (this.seconds() <= 0) {
        clearInterval(timer);
        router.navigate(['/login'], { queryParams: { reason: 'expired' } });
      }
    }, 1000);
    destroyRef.onDestroy(() => clearInterval(timer));
  }
}
