import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SupabaseService } from '../../services/supabase.service';
import { UiStateService } from '../../services/ui-state.service';

type Mode = 'login' | 'forgot' | 'sent';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './login.component.html',
})
export class LoginComponent implements OnInit, OnDestroy {
  mode = signal<Mode>('login');

  email = signal('');
  password = signal('');
  loading = signal(false);
  error = signal<string | null>(null);

  constructor(private supabase: SupabaseService, private router: Router, private ui: UiStateService) {}

  ngOnInit() { this.ui.hideChrome.set(true); }
  ngOnDestroy() { this.ui.hideChrome.set(false); }

  goForgot() {
    this.error.set(null);
    this.mode.set('forgot');
  }

  goLogin() {
    this.error.set(null);
    this.mode.set('login');
  }

  async submit() {
    if (!this.email().trim() || !this.password()) {
      this.error.set('أدخل البريد الإلكتروني وكلمة المرور.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    const { error } = await this.supabase.signIn(this.email().trim(), this.password());
    this.loading.set(false);
    if (error) {
      this.error.set('بيانات الدخول غير صحيحة.');
      return;
    }
    this.router.navigateByUrl('/dashboard');
  }

  async sendReset() {
    const email = this.email().trim();
    if (!email || !email.includes('@')) {
      this.error.set('أدخل بريدًا إلكترونيًا صالحًا.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    // Supabase returns no error even for an unknown email (avoids leaking which
    // emails are registered), so this message is shown either way — by design.
    await this.supabase.resetPasswordForEmail(email);
    this.loading.set(false);
    this.mode.set('sent');
  }
}