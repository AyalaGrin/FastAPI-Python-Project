import { Injectable, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { IDLE_TIMEOUT_MS, IDLE_WARNING_MS } from './config';

const LAST_ACTIVITY_KEY = 'last_activity';
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'wheel', 'touchstart'];

/**
 * מנתק את המשתמש אחרי 15 דקות ללא פעילות (עכבר / מקלדת / גלילה / מגע).
 * זמן הפעילות האחרונה נשמר ב-localStorage, ולכן:
 *  - פעילות בלשונית אחת שומרת על כל הלשוניות מחוברות
 *  - סגירת הדפדפן וחזרה אחרי 15 דקות עדיין מנתקת
 */
@Injectable({ providedIn: 'root' })
export class IdleService {
  /** שניות עד הניתוק - רק בזמן האזהרה (הדקה האחרונה), אחרת null */
  readonly secondsLeft = signal<number | null>(null);

  private timer: ReturnType<typeof setInterval> | null = null;
  private lastWrite = 0;

  private readonly onActivity = () => {
    const now = Date.now();
    if (now - this.lastWrite > 1000) {
      this.lastWrite = now; // לא כותבים ל-storage בכל תזוזת עכבר
      localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    }
  };

  constructor(private auth: AuthService) {}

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

  /** "אני עדיין כאן" */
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
