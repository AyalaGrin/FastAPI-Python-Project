import { Routes } from '@angular/router';
import { AuthGuard, GuestGuard, RoleGuard } from './core/auth.guards';
import { Forbidden } from './pages/forbidden/forbidden';
import { NotFound } from './pages/not-found/not-found';
import { Unauthorized } from './pages/unauthorized/unauthorized';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tasks' },

  // דפים ציבוריים
  {
    path: 'login',
    canActivate: [GuestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [GuestGuard],
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
  },

  // משתמשים מחוברים
  {
    path: 'tasks',
    canActivate: [AuthGuard],
    loadComponent: () => import('./pages/tasks/tasks').then((m) => m.Tasks),
  },
  {
    path: 'projects',
    canActivate: [AuthGuard],
    loadComponent: () => import('./pages/projects/projects').then((m) => m.Projects),
  },

  // לפי תפקיד (משתמש רגיל יקבל את דף 403)
  {
    path: 'users',
    canActivate: [RoleGuard],
    data: { roles: ['admin', 'secretary'] },
    loadComponent: () => import('./pages/users/users').then((m) => m.Users),
  },

  // דפי שגיאה
  { path: 'unauthorized', component: Unauthorized }, // 401
  { path: 'forbidden', component: Forbidden }, // 403
  { path: '**', component: NotFound }, // 404
];
