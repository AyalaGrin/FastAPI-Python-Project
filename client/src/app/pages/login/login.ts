import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/api.service';

const REASON_MESSAGES: Record<string, string> = {
  idle: 'נותקת אוטומטית לאחר 15 דקות ללא פעילות. יש להתחבר מחדש.',
  expired: 'תוקף ההתחברות פג. יש להתחבר מחדש.',
  registered: 'ההרשמה הצליחה! אפשר להתחבר.',
};

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-login',
  styleUrl: './login.css',
  templateUrl: './login.html',
})
export class Login {
  email = '';
  password = '';
  readonly loading = signal(false);
  readonly error = signal('');
  readonly info: string;

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    // message from the page that sent us here (idle logout / expired session / registered)
    this.info = REASON_MESSAGES[this.route.snapshot.queryParamMap.get('reason') ?? ''] ?? '';
  }

  submit(): void {
    this.error.set('');
    this.loading.set(true);
    this.auth.login(this.email.trim(), this.password).subscribe({
      next: () => this.router.navigateByUrl(this.safeReturnUrl()),
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(err.status === 401 ? 'אימייל או סיסמה שגויים.' : errorMessage(err));
      },
    });
  }

  /** Only internal paths - never redirect to another site */
  private safeReturnUrl(): string {
    const url = this.route.snapshot.queryParamMap.get('returnUrl') ?? '';
    return url.startsWith('/') && !url.startsWith('//') ? url : '/tasks';
  }
}
