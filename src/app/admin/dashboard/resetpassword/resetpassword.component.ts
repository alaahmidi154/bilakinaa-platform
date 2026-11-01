import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SupabaseService } from '../../../services/supabase.service';
import { UiStateService } from '../../../services/ui-state.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './resetpassword.component.html',
})
export class ResetPasswordComponent implements OnInit, OnDestroy {
  ready = signal(false);       // the recovery link was valid and Supabase opened a session
  invalidLink = signal(false); // link missing/expired

  password = signal('');
  confirmPassword = signal('');
  saving = signal(false);
  error = signal<string | null>(null);
  done = signal(false);

  strength = computed(() => {
    const p = this.password();
    if (!p) return 0;
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
    if (/[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
    return s;
  });
  strengthLabel = computed(() => ['ضعيفة جدًا', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية'][this.strength()]);

  constructor(private supabase: SupabaseService, private router: Router, private ui: UiStateService) {}

  async ngOnInit() {
    this.ui.hideChrome.set(true);
    // Clicking the emailed link makes Supabase fire a PASSWORD_RECOVERY auth event
    // once it's parsed the URL and opened a temporary session.
    const sub = this.supabase.client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') this.ready.set(true);
    });
    const { data } = await this.supabase.client.auth.getSession();
    if (data.session) this.ready.set(true);
    setTimeout(() => {
      if (!this.ready()) this.invalidLink.set(true);
      sub.data.subscription.unsubscribe();
    }, 2500);
  }

  ngOnDestroy() {
    this.ui.hideChrome.set(false);
  }

  async save() {
    if (this.password().length < 8) return this.error.set('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
    if (this.password() !== this.confirmPassword()) return this.error.set('كلمتا المرور غير متطابقتين.');

    this.saving.set(true);
    this.error.set(null);
    const { error } = await this.supabase.updatePassword(this.password());
    this.saving.set(false);
    if (error) return this.error.set('تعذّر تحديث كلمة المرور. حاول طلب رابط جديد.');
    this.done.set(true);
    setTimeout(() => this.router.navigateByUrl('/dashboard'), 1800);
  }
}