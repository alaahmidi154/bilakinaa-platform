import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { SupabaseService } from '../../services/supabase.service';
import { UiStateService } from '../../services/ui-state.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-dashboard-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './dashboard.component.html',
})
export class DashboardLayoutComponent implements OnInit, OnDestroy {
  links = [
    { key: 'overview', path: '/dashboard', label: 'لوحة التحكم' },
    { key: 'videos', path: '/dashboard/videos', label: 'الفيديوات' },
    { key: 'articles', path: '/dashboard/articles', label: 'المقالات' },
    { key: 'complaints', path: '/dashboard/complaints', label: 'الشكاوي' },
    { key: 'settings', path: '/dashboard/settings', label: 'الاعدادات' },
  ];

  url = signal('');
  pending = signal(0);
  userEmail = signal('');

  today = new Intl.DateTimeFormat('ar-TN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  // The header shows the name of whichever page we're on
  currentLabel = computed(() => {
    const path = this.url().split('?')[0];
    return this.links.find((l) => l.path === path)?.label ?? 'لوحة التحكم';
  });

  userInitial = computed(() => (this.userEmail()[0] ?? 'A').toUpperCase());

  constructor(
    private supabase: SupabaseService,
    private router: Router,
    private ui: UiStateService,
    public toast: ToastService
  ) {
    this.url.set(this.router.url);

    // After every navigation: update the header title + refresh the pending badge
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe((e) => {
        this.url.set(e.urlAfterRedirects);
        this.refreshPending();
      });

    this.supabase.user$
      .pipe(takeUntilDestroyed())
      .subscribe((u) => this.userEmail.set(u?.email ?? ''));
  }

  ngOnInit() {
    this.ui.hideChrome.set(true);
    this.refreshPending();
  }

  ngOnDestroy() {
    this.ui.hideChrome.set(false);
  }

  async refreshPending() {
    this.pending.set(await this.supabase.getPendingComplaintsCount());
  }

  async logout() {
    await this.supabase.signOut();
    this.router.navigateByUrl('/login');
  }
}