import { Routes } from '@angular/router';
import { AuthGuard, GuestGuard, RoleGuard } from './core/auth.guards';
import { ForbiddenPage, NotFoundPage, UnauthorizedPage } from './pages/errors/error-pages';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tasks' },

  // public
  { path: 'login', canActivate: [GuestGuard], loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage) },
  {
    path: 'register',
    canActivate: [GuestGuard],
    loadComponent: () => import('./pages/register/register').then((m) => m.RegisterPage),
  },

  // logged-in users
  { path: 'tasks', canActivate: [AuthGuard], loadComponent: () => import('./pages/tasks/tasks').then((m) => m.TasksPage) },
  {
    path: 'projects',
    canActivate: [AuthGuard],
    loadComponent: () => import('./pages/projects/projects').then((m) => m.ProjectsPage),
  },

  // by role (a regular user gets the 403 page)
  {
    path: 'users',
    canActivate: [RoleGuard],
    data: { roles: ['admin', 'secretary'] },
    loadComponent: () => import('./pages/users/users').then((m) => m.UsersPage),
  },

  // error pages
  { path: 'unauthorized', component: UnauthorizedPage }, // 401
  { path: 'forbidden', component: ForbiddenPage }, // 403
  { path: '**', component: NotFoundPage }, // 404
];
