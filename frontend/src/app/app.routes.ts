import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'auth', loadComponent: () => import('./features/auth/auth.component').then(m => m.AuthComponent) },
  { path: 'dashboard', canActivate: [authGuard], loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
  { path: 'food-log', canActivate: [authGuard], loadComponent: () => import('./features/food-log/food-log.component').then(m => m.FoodLogComponent) },
  { path: 'water', canActivate: [authGuard], loadComponent: () => import('./features/water/water.component').then(m => m.WaterComponent) },
  { path: 'weight', canActivate: [authGuard], loadComponent: () => import('./features/weight/weight.component').then(m => m.WeightComponent) },
  { path: 'analytics', canActivate: [authGuard], loadComponent: () => import('./features/analytics/analytics.component').then(m => m.AnalyticsComponent) },
  { path: 'ml-insights', canActivate: [authGuard], loadComponent: () => import('./features/ml-insights/ml-insights.component').then(m => m.MlInsightsComponent) },
  { path: 'dietitian', canActivate: [authGuard, roleGuard(['Dietitian','Admin'])], loadComponent: () => import('./features/dietitian/dietitian.component').then(m => m.DietitianComponent) },
  { path: 'admin', canActivate: [authGuard, roleGuard(['Admin'])], loadComponent: () => import('./features/admin/admin.component').then(m => m.AdminComponent) },
  { path: '**', redirectTo: 'dashboard' }
];
