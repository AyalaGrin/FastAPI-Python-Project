/**
 * Reads the payload (middle part) of a JWT.
 * NOTE: this does NOT verify the signature - only the server can do that.
 * The client uses it just to know what to show (name, role, expiry).
 */
export function decodeJwt<T>(token: string | null): T | null {
  if (!token) return null;
  try {
    const part = token.split('.')[1];
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as T; // TextDecoder -> supports Hebrew names
  } catch {
    return null;
  }
}

/** true if the token has an exp claim that is still in the future (with a small safety margin) */
export function isTokenValid(payload: { exp?: number } | null, marginSeconds = 10): boolean {
  return !!payload?.exp && payload.exp * 1000 > Date.now() + marginSeconds * 1000;
}
