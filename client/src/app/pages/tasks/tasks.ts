import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { HasRoleDirective } from '../../core/has-role.directive';
import { Project, TASK_STATUSES, Task, User } from '../../core/models';

interface TaskForm {
  id?: number;
  title: string;
  description: string;
  status: string;
  priority: number;
  project_id: number | null;
  user_id: number | null;
}

@Component({
  imports: [FormsModule, HasRoleDirective],
  selector: 'app-tasks',
  styleUrl: './tasks.css',
  templateUrl: './tasks.html',
})
export class Tasks {
  readonly statuses = TASK_STATUSES;
  readonly priorities = [1, 2, 3, 4, 5];

  readonly tasks = signal<Task[]>([]);
  readonly projects = signal<Project[]>([]);
  readonly users = signal<User[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly saving = signal(false);

  /** The task being created / edited, or null when the form is closed */
  readonly form = signal<TaskForm | null>(null);

  readonly statusFilter = signal('');
  readonly projectFilter = signal<number | null>(null);

  readonly filteredTasks = computed(() =>
    this.tasks().filter(
      (t) =>
        (!this.statusFilter() || t.status === this.statusFilter()) &&
        (!this.projectFilter() || t.project_id === this.projectFilter()),
    ),
  );

  constructor(
    private api: ApiService,
    protected auth: AuthService,
    route: ActivatedRoute,
  ) {
    // /tasks?project=3 -> open already filtered by that project
    this.projectFilter.set(Number(route.snapshot.queryParamMap.get('project')) || null);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    forkJoin({ tasks: this.api.getTasks(), projects: this.api.getProjects(), users: this.api.getUsers() }).subscribe({
      next: ({ tasks, projects, users }) => {
        this.tasks.set(tasks);
        this.projects.set(projects);
        this.users.set(users);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  projectName(id: number): string {
    return this.projects().find((p) => p.id === id)?.name ?? `#${id}`;
  }

  userName(id: number): string {
    return this.users().find((u) => u.id === id)?.name ?? `#${id}`;
  }

  statusLabel(value: string): string {
    return this.statuses.find((s) => s.value === value)?.label ?? value;
  }

  // ---------- form ----------

  openCreate(): void {
    this.error.set('');
    this.form.set({
      title: '',
      description: '',
      status: 'todo',
      priority: 1,
      project_id: this.projectFilter() ?? this.projects()[0]?.id ?? null,
      user_id: this.auth.user()?.id ?? null,
    });
  }

  openEdit(task: Task): void {
    this.error.set('');
    this.form.set({ ...task, description: task.description ?? '' });
  }

  closeForm(): void {
    this.form.set(null);
  }

  save(): void {
    const f = this.form();
    if (!f) return;
    this.saving.set(true);
    const base = { title: f.title.trim(), description: f.description.trim() || null, status: f.status, priority: f.priority };

    const request = f.id
      ? this.api.updateTask(f.id, base)
      : this.api.createTask({
          ...base,
          project_id: f.project_id!,
          // a regular user always creates for himself (the server enforces it too)
          user_id: this.auth.hasRole('admin') ? f.user_id! : this.auth.user()!.id,
        });

    request.subscribe({
      next: (saved) => {
        this.tasks.update((list) => (f.id ? list.map((t) => (t.id === saved.id ? saved : t)) : [...list, saved]));
        this.saving.set(false);
        this.form.set(null);
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  remove(task: Task): void {
    if (!confirm(`למחוק את המשימה "${task.title}"?`)) return;
    this.api.deleteTask(task.id).subscribe({
      next: () => this.tasks.update((list) => list.filter((t) => t.id !== task.id)),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }
}
