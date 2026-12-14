import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { AuthService } from './auth.service';
import { Role } from './models';

/** רק משתמשים מחוברים. אחרת - מעבר לדף הכניסה (ואחרי הכניסה חוזרים לכאן) */
@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate {
  constructor(
    private auth: AuthService,
    private router: Router,
  ) {}

  canActivate(_route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    return this.auth.isAuthenticated()
      ? true
      : this.router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }
}

/** רק משתמשים שהתפקיד שלהם (מתוך הטוקן) נמצא ב-route.data.roles. אחרת - דף 403 */
@Injectable({ providedIn: 'root' })
export class RoleGuard implements CanActivate {
  constructor(
    private auth: AuthService,
    private router: Router,
  ) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    if (!this.auth.isAuthenticated()) {
      return this.router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }
    const roles = (route.data['roles'] ?? []) as Role[];
    return roles.length === 0 || this.auth.hasRole(...roles) ? true : this.router.createUrlTree(['/forbidden']);
  }
}

/** דפי כניסה והרשמה - משתמש שכבר מחובר מועבר לאפליקציה */
@Injectable({ providedIn: 'root' })
export class GuestGuard implements CanActivate {
  constructor(
    private auth: AuthService,
    private router: Router,
  ) {}

  canActivate(): boolean | UrlTree {
    return this.auth.isAuthenticated() ? this.router.createUrlTree(['/tasks']) : true;
  }
}
