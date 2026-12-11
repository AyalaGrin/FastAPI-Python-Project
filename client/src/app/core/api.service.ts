import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from './config';
import { Project, Role, Task, User } from './models';

export type TaskCreate = Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'project_id' | 'user_id'>;
export type TaskUpdate = Partial<Pick<Task, 'title' | 'description' | 'status' | 'priority'>>;
export type ProjectData = Pick<Project, 'name' | 'description'>;

/** All the calls to the server. The JWT is added by authInterceptor. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // ---------- tasks ----------
  getTasks(): Observable<Task[]> {
    return this.http.get<Task[]>(`${API_URL}/tasks`);
  }
  createTask(data: TaskCreate): Observable<Task> {
    return this.http.post<Task>(`${API_URL}/tasks`, data);
  }
  updateTask(id: number, data: TaskUpdate): Observable<Task> {
    return this.http.put<Task>(`${API_URL}/tasks/${id}`, data);
  }
  deleteTask(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/tasks/${id}`);
  }

  // ---------- projects ----------
  getProjects(): Observable<Project[]> {
    return this.http.get<Project[]>(`${API_URL}/projects`);
  }
  createProject(data: ProjectData): Observable<Project> {
    return this.http.post<Project>(`${API_URL}/projects`, data);
  }
  updateProject(id: number, data: ProjectData): Observable<Project> {
    return this.http.put<Project>(`${API_URL}/projects/${id}`, data);
  }
  deleteProject(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/projects/${id}`);
  }

  // ---------- users ----------
  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${API_URL}/users`);
  }
  updateUserRole(id: number, role: Role): Observable<User> {
    return this.http.put<User>(`${API_URL}/users/${id}`, { role });
  }
  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/users/${id}`);
  }
}

/** A readable message for the user from an HTTP error */
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'השרת אינו זמין. ודאו שהשרת רץ בכתובת ' + API_URL;
    if (err.status === 409) return 'לא ניתן למחוק: קיימות משימות שמשויכות לפריט זה.';
    if (err.status === 422) return 'הנתונים שהוזנו אינם תקינים.';
    if (typeof err.error?.detail === 'string') return err.error.detail;
  }
  return 'אירעה שגיאה, נסו שוב.';
}
