import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { IDLE_TIMEOUT_MS, IDLE_WARNING_MS } from './config';

const LAST_ACTIVITY_KEY = 'last_activity';
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'wheel', 'touchstart'];

/**
 * Logs the user out after 15 minutes without activity (mouse / keyboard / scroll / touch).
 * The last activity time is kept in localStorage, so:
 *  - activity in one tab keeps all the tabs alive
 *  - closing the browser and coming back after 15 minutes still logs out
 */
@Injectable({ providedIn: 'root' })
export class IdleService {
  private readonly auth = inject(AuthService);

  /** Seconds until logout - only while in the warning window (last minute), otherwise null */
  readonly secondsLeft = signal<number | null>(null);

  private timer: ReturnType<typeof setInterval> | null = null;
  private lastWrite = 0;

  private readonly onActivity = () => {
    const now = Date.now();
    if (now - this.lastWrite > 1000) {
      this.lastWrite = now; // don't write to storage on every mouse move
      localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    }
  };

  start(): void {
    if (this.timer) return;
    if (!localStorage.getItem(LAST_ACTIVITY_KEY)) this.stayActive();
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, this.onActivity, { passive: true }));
    this.timer = setInterval(() => this.check(), 1000);
    this.check();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, this.onActivity));
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    this.secondsLeft.set(null);
  }

  /** "I'm still here" */
  stayActive(): void {
    this.lastWrite = Date.now();
    localStorage.setItem(LAST_ACTIVITY_KEY, String(this.lastWrite));
    this.secondsLeft.set(null);
  }

  private check(): void {
    const last = Number(localStorage.getItem(LAST_ACTIVITY_KEY)) || Date.now();
    const remaining = IDLE_TIMEOUT_MS - (Date.now() - last);

    if (remaining <= 0) {
      this.stop();
      this.auth.logout('idle');
      return;
    }
    this.secondsLeft.set(remaining <= IDLE_WARNING_MS ? Math.ceil(remaining / 1000) : null);
  }
}
