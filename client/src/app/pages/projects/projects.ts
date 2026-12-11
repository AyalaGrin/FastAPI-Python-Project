import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { HasRoleDirective } from '../../core/has-role.directive';
import { Project } from '../../core/models';

interface ProjectForm {
  id?: number;
  name: string;
  description: string;
}

@Component({
  selector: 'app-projects',
  imports: [FormsModule, RouterLink, HasRoleDirective],
  templateUrl: './projects.html',
})
export class ProjectsPage {
  private readonly api = inject(ApiService);

  readonly projects = signal<Project[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly saving = signal(false);
  readonly form = signal<ProjectForm | null>(null);

  constructor() {
    this.api.getProjects().subscribe({
      next: (projects) => {
        this.projects.set(projects);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.error.set('');
    this.form.set({ name: '', description: '' });
  }

  openEdit(project: Project): void {
    this.error.set('');
    this.form.set({ id: project.id, name: project.name, description: project.description ?? '' });
  }

  closeForm(): void {
    this.form.set(null);
  }

  save(): void {
    const f = this.form();
    if (!f) return;
    this.saving.set(true);
    const data = { name: f.name.trim(), description: f.description.trim() || null };
    const request = f.id ? this.api.updateProject(f.id, data) : this.api.createProject(data);

    request.subscribe({
      next: (saved) => {
        this.projects.update((list) => (f.id ? list.map((p) => (p.id === saved.id ? saved : p)) : [...list, saved]));
        this.saving.set(false);
        this.form.set(null);
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  remove(project: Project): void {
    if (!confirm(`למחוק את הפרויקט "${project.name}"?`)) return;
    this.api.deleteProject(project.id).subscribe({
      next: () => this.projects.update((list) => list.filter((p) => p.id !== project.id)),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }
}
