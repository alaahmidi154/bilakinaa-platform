import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./home/home.component').then(m => m.HomeComponent) },
  { path: 'videos', data: { tab: 'videos' }, loadComponent: () => import('./media-library/media-library.component').then(m => m.MediaLibraryComponent) },
  { path: 'articles', data: { tab: 'articles' }, loadComponent: () => import('./media-library/media-library.component').then(m => m.MediaLibraryComponent) },
  { path: 'login', loadComponent: () => import('./admin/login/login.component').then(m => m.LoginComponent) },

  { path: 'reset-password', loadComponent: () => import('./admin/dashboard/resetpassword/resetpassword.component').then(m => m.ResetPasswordComponent) },
  
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('./admin/dashboard/dashboard.component').then(m => m.DashboardLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./admin/dashboard/overview/overview.component').then(m => m.DashboardOverviewComponent) },
      { path: 'videos', loadComponent: () => import('./admin/dashboard/videos/videos.component').then(m => m.DashboardVideosComponent) },
      { path: 'articles', loadComponent: () => import('./admin/dashboard/articles/articles.component').then(m => m.DashboardArticlesComponent) },
      { path: 'complaints', loadComponent: () => import('./admin/dashboard/complaints/complaints.component').then(m => m.DashboardComplaintsComponent) },
      { path: 'settings', loadComponent: () => import('./admin/dashboard/settings/settings.component').then(m => m.DashboardSettingsComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];