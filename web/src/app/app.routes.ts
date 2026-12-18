import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/guards';
import { Shell } from './layout/shell';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: '',
    component: Shell, // barre du haut + contenu
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'moderation' },
      { path: 'moderation', loadComponent: () => import('./pages/moderation/moderation').then((m) => m.Moderation) },
      { path: 'stats', loadComponent: () => import('./pages/stats/stats').then((m) => m.StatsPage) },
      {
        path: 'audit',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/audit/audit').then((m) => m.Audit),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
