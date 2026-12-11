import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';
import { AuthService } from './auth.service';
import { Role } from './models';

/**
 * Renders the element only if the logged-in user has one of the given roles.
 * Usage:  <button *appHasRole="['admin']">Edit</button>
 * The element is not hidden with CSS - it is not created at all.
 */
@Directive({ selector: '[appHasRole]' })
export class HasRoleDirective {
  private readonly templateRef = inject(TemplateRef);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly auth = inject(AuthService);

  readonly appHasRole = input.required<Role | Role[]>();

  private shown = false;

  constructor() {
    // Re-evaluated automatically when the user (token) changes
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
