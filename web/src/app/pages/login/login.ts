import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/labels';

@Component({
  selector: 'app-login',
  template: `
    <div class="login-wrap">
      <form class="card login" (submit)="submit($event)">
        <h1>ByMap</h1>
        <p class="muted">Console de modération</p>

        <label for="email">E-mail</label>
        <input id="email" type="email" autocomplete="username" required
               [value]="email()" (input)="email.set(value($event))" />

        <label for="password">Mot de passe</label>
        <input id="password" type="password" autocomplete="current-password" required
               [value]="password()" (input)="password.set(value($event))" />

        @if (error()) {
          <p class="alert error" role="alert">{{ error() }}</p>
        }

        <button type="submit" class="btn primary" [disabled]="loading() || !email() || !password()">
          {{ loading() ? 'Connexion…' : 'Se connecter' }}
        </button>
      </form>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    this.loading.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.email().trim(), this.password());
      await this.router.navigateByUrl('/moderation');
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }
}
