import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ROLE_LABELS } from '../core/labels';

/** Cadre commun aux pages connectées : barre de navigation + contenu. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <span class="brand">ByMap <small>Console de modération</small></span>
      <nav>
        <a routerLink="/moderation" routerLinkActive="active">File de modération</a>
        <a routerLink="/stats" routerLinkActive="active">Statistiques</a>
        @if (auth.isAdmin()) {
          <a routerLink="/audit" routerLinkActive="active">Journal d'audit</a>
        }
      </nav>
      @if (auth.user(); as user) {
        <div class="who">
          <span>{{ user.name }} · <em>{{ roleLabels[user.role] }}</em></span>
          <button type="button" class="btn ghost" (click)="auth.logout()">Se déconnecter</button>
        </div>
      }
    </header>
    <main class="page">
      <router-outlet />
    </main>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly roleLabels = ROLE_LABELS;
}
