export type Role = 'admin' | 'secretary' | 'user';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  created_at: string;
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: string;
  priority: number;
  user_id: number;
  project_id: number;
  created_at: string;
}

/** התשובה של POST /login ושל POST /refresh */
export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

/** השדות שהשרת שם בתוך ה-JWT */
export interface TokenPayload {
  sub: string;
  role?: Role;
  name?: string;
  exp: number;
  type: 'access' | 'refresh';
}

/** המשתמש המחובר, כפי שנקרא מתוך טוקן הגישה */
export interface CurrentUser {
  id: number;
  name: string;
  role: Role;
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'מנהל/ת',
  secretary: 'מזכיר/ה',
  user: 'משתמש/ת',
};

export const TASK_STATUSES = [
  { value: 'todo', label: 'לביצוע' },
  { value: 'in_progress', label: 'בתהליך' },
  { value: 'done', label: 'הושלם' },
];
