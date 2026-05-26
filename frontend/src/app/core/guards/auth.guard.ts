import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.isLoggedIn()) return true;
  inject(Router).navigate(['/auth']);
  return false;
};

export const roleGuard = (roles: string[]): CanActivateFn => () => {
  const role = inject(AuthService).currentUser()?.role ?? '';
  if (roles.includes(role)) return true;
  inject(Router).navigate(['/dashboard']);
  return false;
};
