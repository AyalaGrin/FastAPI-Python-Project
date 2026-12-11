import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/api.service';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink],
  templateUrl: './register.html',
})
export class RegisterPage {
  name = '';
  email = '';
  password = '';
  readonly loading = signal(false);
  readonly error = signal('');

  constructor(
    private auth: AuthService,
    private router: Router,
  ) {}

  submit(): void {
    this.error.set('');
    this.loading.set(true);
    this.auth.register(this.name.trim(), this.email.trim(), this.password).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { reason: 'registered' } }),
      error: (err) => {
        this.loading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
