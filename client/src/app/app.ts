import { Component, effect, untracked } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { HasRoleDirective } from './core/has-role.directive';
import { IdleService } from './core/idle.service';
import { ROLE_LABELS } from './core/models';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, HasRoleDirective],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly roleLabels = ROLE_LABELS;

  constructor(
    protected auth: AuthService,
    protected idle: IdleService,
  ) {
    // Watch for inactivity only while someone is logged in
    effect(() => {
      const loggedIn = this.auth.isLoggedIn();
      untracked(() => (loggedIn ? this.idle.start() : this.idle.stop()));
    });
  }

  logout(): void {
    this.auth.logout();
  }
}
