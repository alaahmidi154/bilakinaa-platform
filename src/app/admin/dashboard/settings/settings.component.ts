import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase.service';
import { ToastService, describeError } from '../../../services/toast.service';

interface LogRow {
  id: number;
  actor_email: string | null;
  action: string;
  detail: string | null;
  created_at: string;
}

// action key -> (icon-ish label, human sentence)
const ACTION_LABELS: Record<string, string> = {
  'video.create': 'أضاف فيديو',
  'video.update': 'عدّل فيديو',
  'video.delete': 'حذف فيديو',
  'video.sync': 'زامن فيديوات من يوتيوب',
  'article.create': 'نشر مقالًا',
  'article.update': 'عدّل مقالًا',
  'article.delete': 'حذف مقالًا',
  'complaint.status': 'غيّر حالة شكوى',
  'account.password': 'غيّر كلمة المرور',
};

@Component({
  selector: 'app-dashboard-settings',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './settings.component.html',
})
export class DashboardSettingsComponent implements OnInit {
  // account
  newPassword = signal('');
  confirmPassword = signal('');
  savingPassword = signal(false);
  userEmail = signal('');

  // activity log
  log = signal<LogRow[]>([]);
  loadingLog = signal(true);
  logError = signal<string | null>(null);

  private rtf = new Intl.RelativeTimeFormat('ar-TN', { numeric: 'auto' });

  passwordStrength = computed(() => {
    const p = this.newPassword();
    if (!p) return 0;
    let score = 0;
    if (p.length >= 8) score++;
    if (p.length >= 12) score++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score++;
    if (/[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p)) score++;
    return score;
  });
  strengthLabel = computed(() => ['ضعيفة جدًا', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية'][this.passwordStrength()]);

  constructor(private supabase: SupabaseService, private toast: ToastService, private router: Router) {}

  ngOnInit() {
    this.supabase.user$.subscribe((u) => this.userEmail.set(u?.email ?? ''));
    this.loadLog();
  }

  async loadLog() {
    this.loadingLog.set(true);
    const { data, error } = await this.supabase.getActivityLog();
    this.loadingLog.set(false);
    if (error) {
      this.logError.set(describeError(error));
      return;
    }
    this.log.set((data as LogRow[]) ?? []);
  }

  actionLabel(a: string) {
    return ACTION_LABELS[a] ?? a;
  }

  // "قبل 3 ساعات" / "أمس"
  ago(iso: string) {
    const diff = (new Date(iso).getTime() - Date.now()) / 1000;
    const abs = Math.abs(diff);
    if (abs < 60) return 'الآن';
    if (abs < 3600) return this.rtf.format(Math.round(diff / 60), 'minute');
    if (abs < 86400) return this.rtf.format(Math.round(diff / 3600), 'hour');
    if (abs < 86400 * 30) return this.rtf.format(Math.round(diff / 86400), 'day');
    return this.rtf.format(Math.round(diff / (86400 * 30)), 'month');
  }

  async changePassword() {
    if (this.newPassword().length < 8) return this.toast.error('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
    if (this.newPassword() !== this.confirmPassword()) return this.toast.error('كلمتا المرور غير متطابقتين.');

    this.savingPassword.set(true);
    const { error } = await this.supabase.updatePassword(this.newPassword());
    this.savingPassword.set(false);
    if (error) return this.toast.error(describeError(error));

    this.supabase.logActivity('account.password');
    this.toast.success('تم تحديث كلمة المرور بنجاح.');
    this.newPassword.set('');
    this.confirmPassword.set('');
    this.loadLog();
  }

  async logoutEverywhere() {
    if (!confirm('سيتم تسجيل الخروج من هذا الجهاز وكل الأجهزة الأخرى. متابعة؟')) return;
    await this.supabase.signOutEverywhere();
    this.router.navigateByUrl('/login');
  }
}