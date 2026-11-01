import { Component, OnInit, computed, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SupabaseService } from '../../../services/supabase.service';

interface ComplaintRow {
  id: string;
  name: string;
  subject: string;
  status: 'pending' | 'done';
  created_at: string;
}

interface RecentVideo {
  id: string;
  youtube_id: string;
  title: string;
  published_at?: string;
}

const WEEK = 7 * 24 * 60 * 60 * 1000;

@Component({
  selector: 'app-dashboard-overview',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  templateUrl: './overview.component.html',
})
export class DashboardOverviewComponent implements OnInit {
  loading = signal(true);

  videoCount = signal(0);
  articleCount = signal(0);
  pendingCount = signal(0);

  complaints = signal<ComplaintRow[]>([]);
  recentVideos = signal<RecentVideo[]>([]);
  latestArticle = signal<string | null>(null);

  greeting = new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير';

  private rtf = new Intl.RelativeTimeFormat('ar-TN', { numeric: 'auto' });

  totalComplaints = computed(() => this.complaints().length);
  doneCount = computed(() => this.complaints().filter((c) => c.status === 'done').length);
  recentComplaints = computed(() => this.complaints().slice(0, 5));
  latestVideoDate = computed(() => this.recentVideos()[0]?.published_at);

  // Last 8 rolling 7-day windows. Index 7 = the most recent 7 days.
  weeks = computed(() => {
    const now = Date.now();
    const buckets = Array.from({ length: 8 }, (_, k) => ({
      count: 0,
      height: 3,
      label: new Date(now - (8 - k) * WEEK).toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric' }),
    }));

    for (const c of this.complaints()) {
      const weeksAgo = Math.floor((now - new Date(c.created_at).getTime()) / WEEK);
      if (weeksAgo >= 0 && weeksAgo < 8) buckets[7 - weeksAgo].count++;
    }

    const max = Math.max(1, ...buckets.map((b) => b.count));
    // 85% cap leaves room for the number that sits above each bar
    return buckets.map((b) => ({
      ...b,
      height: b.count === 0 ? 3 : Math.max(12, (b.count / max) * 85),
    }));
  });

  thisWeek = computed(() => this.weeks()[7].count);
  delta = computed(() => this.weeks()[7].count - this.weeks()[6].count);
  eightWeekTotal = computed(() => this.weeks().reduce((sum, w) => sum + w.count, 0));

  constructor(private supabase: SupabaseService) {}

  async ngOnInit() {
    await this.load();
  }

  async load() {
    this.loading.set(true);
    try {
      const [v, a, p, comp, vids, arts] = await Promise.all([
        this.supabase.getVideosCount(),
        this.supabase.getArticlesCount(),
        this.supabase.getPendingComplaintsCount(),
        this.supabase.getComplaints(),
        this.supabase.searchVideos({ query: '', sortOrder: 'newest', from: 0, to: 4 }),
        this.supabase.searchArticles({ query: '', sortOrder: 'newest', from: 0, to: 0 }),
      ]);

      this.videoCount.set(v);
      this.articleCount.set(a);
      this.pendingCount.set(p);
      if (!comp.error) this.complaints.set((comp.data as ComplaintRow[]) ?? []);
      if (!vids.error) this.recentVideos.set((vids.data as RecentVideo[]) ?? []);
      if (!arts.error) this.latestArticle.set(arts.data?.[0]?.title ?? null);
    } finally {
      this.loading.set(false);
    }
  }

  // "قبل 3 ساعات" / "أمس" / "قبل شهرين"
  ago(iso?: string) {
    if (!iso) return '';
    const diff = (new Date(iso).getTime() - Date.now()) / 1000;
    const abs = Math.abs(diff);
    if (abs < 3600) return this.rtf.format(Math.round(diff / 60), 'minute');
    if (abs < 86400) return this.rtf.format(Math.round(diff / 3600), 'hour');
    if (abs < 86400 * 30) return this.rtf.format(Math.round(diff / 86400), 'day');
    if (abs < 86400 * 365) return this.rtf.format(Math.round(diff / (86400 * 30)), 'month');
    return this.rtf.format(Math.round(diff / (86400 * 365)), 'year');
  }
}