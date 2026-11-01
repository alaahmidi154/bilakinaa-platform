import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';

export const authGuard: CanActivateFn = async () => {
  const supabase = inject(SupabaseService);
  const router = inject(Router);
  const { data } = await supabase.client.auth.getSession();
  // Returning a UrlTree lets the router cancel and redirect in one step,
  // instead of navigating from inside the guard and then returning false.
  return data.session ? true : router.parseUrl('/login');
};
