import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ROLE_LABELS, Role, User } from '../../core/models';

/** Route allowed for admin + secretary. Only admin sees the edit controls. */
@Component({
  selector: 'app-users',
  imports: [FormsModule, DatePipe],
  templateUrl: './users.html',
})
export class UsersPage {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  readonly roleLabels = ROLE_LABELS;
  readonly roles = Object.keys(ROLE_LABELS) as Role[];

  readonly users = signal<User[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() {
    this.api.getUsers().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  isMe(user: User): boolean {
    return user.id === this.auth.user()?.id;
  }

  changeRole(user: User, role: Role): void {
    this.error.set('');
    this.api.updateUserRole(user.id, role).subscribe({
      next: (saved) => this.users.update((list) => list.map((u) => (u.id === saved.id ? saved : u))),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  remove(user: User): void {
    if (!confirm(`למחוק את המשתמש "${user.name}"?`)) return;
    this.error.set('');
    this.api.deleteUser(user.id).subscribe({
      next: () => this.users.update((list) => list.filter((u) => u.id !== user.id)),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }
}
