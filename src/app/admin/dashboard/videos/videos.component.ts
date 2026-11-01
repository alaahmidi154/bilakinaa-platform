import { Component, HostListener, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase.service';
import { ToastService, describeError } from '../../../services/toast.service';
import { VideoItem } from '../../../models/content.model';

type VideoRow = VideoItem;

const HANDLE_KEY = 'bk_yt_handle';

// localStorage can be missing (server rendering) or throw (Safari private mode, storage
// blocked by the browser). A remembered handle is a convenience, never a requirement.
function readStoredHandle(): string {
  try {
    return localStorage.getItem(HANDLE_KEY) ?? '';
  } catch {
    return '';
  }
}
function storeHandle(value: string): void {
  try {
    localStorage.setItem(HANDLE_KEY, value);
  } catch {
    /* ignore: the prompt will simply ask again next time */
  }
}
type Placement = 'none' | 'hero' | 'featured';
type Filter = 'all' | 'hero' | 'featured';
type SortOrder = 'newest' | 'oldest';

const PAGE_SIZE = 20;

interface VideoForm {
  id: string | null;
  youtube_id: string;
  
  title: string;
  description: string;
  placement: Placement;
  hero_order: number | null;
  hero_subtitle: string;
}

const emptyForm = (): VideoForm => ({
  id: null, youtube_id: '', title: '', description: '',
  placement: 'none', hero_order: null, hero_subtitle: '',
});

// Accepts a full YouTube link (watch / youtu.be / shorts / embed) or a bare 11-character id
function extractYoutubeId(input: string): string | null {
  const s = input.trim();
  const m = s.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{11}$/.test(s) ? s : null;
}

@Component({
  selector: 'app-dashboard-videos',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  templateUrl: './videos.component.html',
})
export class DashboardVideosComponent implements OnInit, OnDestroy {
  // list state
  videos = signal<VideoRow[]>([]);
  total = signal(0);
  page = signal(0);
  query = signal('');
  sortOrder = signal<SortOrder>('newest');
  filter = signal<Filter>('all');
  loading = signal(true);
  loadError = signal<string | null>(null);

  filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'الكل' },
    { key: 'hero', label: 'الواجهة الرئيسية' },
    { key: 'featured', label: 'الأكثر مشاهدة' },
  ];

  // delete (inline confirm)
  confirmId = signal<string | null>(null);
  deleting = signal(false);

  // free YouTube RSS sync (see supabase/functions/youtube-sync)
  syncing = signal(false);
  channelHandle = signal(readStoredHandle());
  showSyncPrompt = signal(false);

  // form state
  showForm = signal(false);
  saving = signal(false);
  form = signal<VideoForm>(emptyForm());
  private initial = signal(JSON.stringify(emptyForm()));
  featuredNow = signal<{ id: string; title: string } | null>(null);
  maxHeroOrder = signal(0);

  private searchTimeout?: ReturnType<typeof setTimeout>;
  private loadSeq = 0;

  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  fromN = computed(() => (this.total() === 0 ? 0 : this.page() * PAGE_SIZE + 1));
  toN = computed(() => Math.min((this.page() + 1) * PAGE_SIZE, this.total()));
  hasPrev = computed(() => this.page() > 0);
  hasNext = computed(() => this.page() + 1 < this.totalPages());

  dirty = computed(() => JSON.stringify(this.form()) !== this.initial());
  parsedId = computed(() => extractYoutubeId(this.form().youtube_id));
  // shown in the form when picking "most watched" would replace another video
  replacing = computed(() => {
    const f = this.form();
    const cur = this.featuredNow();
    return f.placement === 'featured' && cur && cur.id !== f.id ? cur : null;
  });

  constructor(private supabase: SupabaseService, private toast: ToastService) {}

openSync() {
    this.showSyncPrompt.set(true);
  }

  confirmHandleAndSync() {
    const h = this.channelHandle().trim();
    if (!h) return;
    storeHandle(h);
    this.showSyncPrompt.set(false);
    this.runSync();
  }

  async runSync() {
    this.syncing.set(true);
    try {
      const h = this.channelHandle().trim();
      const isChannelId = /^UC[0-9A-Za-z_-]{22}$/.test(h);
      const { data, error } = await this.supabase.client.functions.invoke('youtube-sync', {
        body: isChannelId ? { channelId: h } : { handle: h },
      });

      if (error) {
        this.toast.error('تعذّرت المزامنة: ' + (await this.syncErrorMessage(error)));
        return;
      }
      if (data?.error) {
        this.toast.error(data.error);
        return;
      }
      const added = Number(data?.added ?? 0);
      const skipped = Number(data?.skipped ?? 0);
      this.toast.success(`تمت المزامنة: أُضيف ${added}، تخطّي ${skipped} (موجود مسبقًا).`);
      if (added > 0) this.supabase.logActivity('video.sync', `+${added}`);
      await this.load();
    } catch (e) {
      // invoke() can reject (network down, CORS failure) instead of returning { error }.
      this.toast.error('تعذّرت المزامنة: ' + (e instanceof Error ? e.message : 'خطأ غير متوقع'));
    } finally {
      // Previously an exception here left the button stuck on "syncing" forever.
      this.syncing.set(false);
    }
  }

  // supabase-js reports every non-2xx as the generic "Edge Function returned a non-2xx
  // status code"; the useful message is in the response body the function sent back.
  private async syncErrorMessage(error: unknown): Promise<string> {
    const response = (error as { context?: Response }).context;
    if (response && typeof response.json === 'function') {
      try {
        const body = await response.json();
        if (body?.error) return String(body.error);
      } catch {
        /* body wasn't JSON; fall through to the generic message */
      }
    }
    return error instanceof Error ? error.message : 'خطأ غير معروف';
  }

  ngOnInit() {
    this.load();
  }

  ngOnDestroy() {
    clearTimeout(this.searchTimeout);
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.showForm()) this.cancel();
    else if (this.confirmId()) this.cancelDelete();
  }

  // ───────── list ─────────
  async load(): Promise<void> {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.loadError.set(null);

    const from = this.page() * PAGE_SIZE;
    const { data, error, count } = await this.supabase.adminSearchVideos({
      query: this.query(),
      sortOrder: this.sortOrder(),
      filter: this.filter(),
      from,
      to: from + PAGE_SIZE - 1,
    });
    if (seq !== this.loadSeq) return; // a newer request already replaced this one

    // asked for a page past the end (e.g. after deleting the last row of the last page)
    if (error?.code === 'PGRST103' && this.page() > 0) {
      this.page.set(0);
      return this.load();
    }

    this.loading.set(false);
    if (error) {
      this.videos.set([]);
      this.total.set(0);
      this.loadError.set(describeError(error));
      return;
    }
    this.videos.set((data as VideoRow[]) ?? []);
    this.total.set(count ?? 0);
  }

  onSearch(value: string) {
    this.query.set(value);
    clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => {
      this.page.set(0);
      this.load();
    }, 350);
  }

  clearSearch() {
    this.onSearch('');
  }

  setFilter(f: Filter) {
    if (this.filter() === f) return;
    this.filter.set(f);
    this.page.set(0);
    this.load();
  }

  setSort(order: SortOrder) {
    this.sortOrder.set(order);
    this.page.set(0);
    this.load();
  }

  goPage(delta: number) {
    this.page.update((p) => p + delta);
    this.load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  placementOf(v: VideoRow): Placement {
    return v.hero_order != null ? 'hero' : v.featured ? 'featured' : 'none';
  }

  fmt(iso?: string) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('ar-TN', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  // ───────── delete ─────────
  askDelete(id: string) {
    this.confirmId.set(id);
  }

  cancelDelete() {
    this.confirmId.set(null);
  }

  async confirmDelete(id: string) {
    this.deleting.set(true);
    const target = this.videos().find((v) => v.id === id);
    const { error } = await this.supabase.deleteVideo(id);
    this.deleting.set(false);
    this.confirmId.set(null);
    if (error) {
      this.toast.error(describeError(error));
      return;
    }
    this.supabase.logActivity('video.delete', target?.title);
    this.toast.success('تم حذف الفيديو.');
    await this.load();
  }

  // ───────── form ─────────
  private setForm(f: VideoForm) {
    this.form.set(f);
    this.initial.set(JSON.stringify(f));
  }

  private async loadPlacementInfo() {
    const [feat, max] = await Promise.all([this.supabase.getFeaturedVideo(), this.supabase.getMaxHeroOrder()]);
    this.featuredNow.set(feat);
    this.maxHeroOrder.set(max);
  }

  openNew() {
    this.setForm(emptyForm());
    this.showForm.set(true);
    this.loadPlacementInfo();
  }

  openEdit(v: VideoRow) {
    this.setForm({
      id: v.id,
      youtube_id: v.youtube_id,
      title: v.title,
      description: v.description ?? '',
      placement: this.placementOf(v),
      hero_order: v.hero_order,
      hero_subtitle: v.hero_subtitle ?? '',
    });
    this.showForm.set(true);
    this.loadPlacementInfo();
  }

  cancel() {
    if (this.dirty() && !confirm('لديك تغييرات غير محفوظة. هل تريد تجاهلها؟')) return;
    this.showForm.set(false);
  }

  updateForm<K extends keyof VideoForm>(key: K, value: VideoForm[K]) {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  // tidy a pasted link into just the id when the field loses focus
  tidyYoutubeId() {
    const id = this.parsedId();
    if (id && id !== this.form().youtube_id) this.updateForm('youtube_id', id);
  }

  setPlacement(p: Placement) {
    this.form.update((f) => ({
      ...f,
      placement: p,
      // suggest the next free slot so two hero videos don't share a position
      hero_order: p === 'hero' && f.hero_order == null ? this.maxHeroOrder() + 1 : f.hero_order,
    }));
  }

  async save() {
    const f = this.form();
    const youtubeId = extractYoutubeId(f.youtube_id);
    if (!youtubeId) {
      this.toast.error('معرّف يوتيوب غير صالح. الصق رابط الفيديو أو المعرّف المكوّن من 11 حرفًا.');
      return;
    }
    if (!f.title.trim()) {
      this.toast.error('العنوان مطلوب.');
      return;
    }

    this.saving.set(true);

    const payload = {
      youtube_id: youtubeId,
      title: f.title.trim(),
      description: f.description.trim(),
      featured: f.placement === 'featured',
      hero_order: f.placement === 'hero' ? Math.max(1, Math.round(Number(f.hero_order) || 1)) : null,
      hero_subtitle: f.placement === 'hero' ? f.hero_subtitle.trim() || null : null,
    };

    if (payload.hero_order !== null) {
      const clash = await this.supabase.getVideoAtHeroOrder(payload.hero_order, f.id);
      if (clash) {
        this.saving.set(false);
        this.toast.error(`الترتيب ${payload.hero_order} في الواجهة الرئيسية مستخدم من «${clash.title}». اختر رقمًا آخر.`);
        return;
      }
    }

    let savedId = f.id;
    if (f.id) {
      const { error } = await this.supabase.updateVideo(f.id, payload);
      if (error) return this.fail(error);
    } else {
      const { data, error } = await this.supabase.adminCreateVideo(payload);
      if (error) return this.fail(error);
      savedId = (data as { id: string } | null)?.id ?? null;
    }

    // only one video can hold the "most watched" slot
    if (payload.featured && savedId) {
      const { error } = await this.supabase.clearFeaturedExcept(savedId);
      if (error) this.toast.error('حُفظ الفيديو لكن تعذّر إلغاء تمييز الفيديو السابق: ' + describeError(error));
    }

    this.saving.set(false);
    this.showForm.set(false);
    this.supabase.logActivity(f.id ? 'video.update' : 'video.create', payload.title);
    this.toast.success(f.id ? 'تم حفظ التعديلات.' : 'تمت إضافة الفيديو.');
    await this.load();
  }

  private fail(error: { code?: string; message?: string }) {
    this.saving.set(false);
    this.toast.error(describeError(error));
  }
}