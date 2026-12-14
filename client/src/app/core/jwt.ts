/**
 * קורא את ה-payload (החלק האמצעי) של JWT.
 * שימו לב: זה לא בודק את החתימה - רק השרת יכול לעשות זאת.
 * צד הלקוח משתמש בזה רק כדי לדעת מה להציג (שם, תפקיד, תוקף).
 */
export function decodeJwt<T>(token: string | null): T | null {
  if (!token) return null;
  try {
    const part = token.split('.')[1];
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as T; // TextDecoder - תומך בשמות בעברית
  } catch {
    return null;
  }
}

/** true אם לטוקן יש exp שעדיין בעתיד (עם מרווח ביטחון קטן) */
export function isTokenValid(payload: { exp?: number } | null, marginSeconds = 10): boolean {
  return !!payload?.exp && payload.exp * 1000 > Date.now() + marginSeconds * 1000;
}
