import { Directive, TemplateRef, ViewContainerRef, effect, input } from '@angular/core';
import { AuthService } from './auth.service';
import { Role } from './models';

/**
 * מציג את האלמנט רק אם למשתמש המחובר יש אחד מהתפקידים שהועברו.
 * שימוש:  <button *appHasRole="['admin']">Edit</button>
 * האלמנט לא מוסתר עם CSS - הוא בכלל לא נוצר.
 */
@Directive({ selector: '[appHasRole]' })
export class HasRoleDirective {
  readonly appHasRole = input.required<Role | Role[]>();

  private shown = false;

  constructor(
    private templateRef: TemplateRef<unknown>,
    private viewContainer: ViewContainerRef,
    private auth: AuthService,
  ) {
    // מחושב מחדש אוטומטית כשהמשתמש (הטוקן) משתנה
    effect(() => {
      const value = this.appHasRole();
      const allowed = this.auth.hasRole(...(Array.isArray(value) ? value : [value]));
      if (allowed && !this.shown) {
        this.viewContainer.createEmbeddedView(this.templateRef);
        this.shown = true;
      } else if (!allowed && this.shown) {
        this.viewContainer.clear();
        this.shown = false;
      }
    });
  }
}
