import { Component, HostListener, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase.service';
import { ToastService, describeError } from '../../../services/toast.service';
import { Article, ArticlePayload } from '../../../models/content.model';

type SortOrder = 'newest' | 'oldest';
const PAGE_SIZE = 20;

interface ArticleForm {
  id: string | null;
  title: string;
  excerpt: string;
  category: string;
  cover_url: string;
  content: string;
  onHome: boolean;
  home_order: number | null;
}

const emptyForm = (): ArticleForm => ({
  id: null, title: '', excerpt: '', category: '', cover_url: '', content: '',
  onHome: false, home_order: null,
});

@Component({
  selector: 'app-dashboard-articles',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  templateUrl: './articles.component.html',
})
export class DashboardArticlesComponent implements OnInit, OnDestroy {
  // list state
  articles = signal<Article[]>([]);
  total = signal(0);
  page = signal(0);
  query = signal('');
  sortOrder = signal<SortOrder>('newest');
  category = signal('');
  noCoverOnly = signal(false);
  categories = signal<string[]>([]);
  loading = signal(true);
  loadError = signal<string | null>(null);

  // delete
  confirmId = signal<string | null>(null);
  deleting = signal(false);

  // form
  showForm = signal(false);
  saving = signal(false);
  uploadingCover = signal(false);
  form = signal<ArticleForm>(emptyForm());
  private initial = signal(JSON.stringify(emptyForm()));
  homeCount = signal(0);       // how many articles currently hold a homepage slot
  maxHomeOrder = signal(0);

  private searchTimeout?: ReturnType<typeof setTimeout>;
  private loadSeq = 0;

  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  fromN = computed(() => (this.total() === 0 ? 0 : this.page() * PAGE_SIZE + 1));
  toN = computed(() => Math.min((this.page() + 1) * PAGE_SIZE, this.total()));
  hasPrev = computed(() => this.page() > 0);
  hasNext = computed(() => this.page() + 1 < this.totalPages());

  dirty = computed(() => JSON.stringify(this.form()) !== this.initial());
  wordCount = computed(() => this.form().content.trim().split(/\s+/).filter(Boolean).length);
  readMinutes = computed(() => Math.max(1, Math.round(this.wordCount() / 200)));

  constructor(private supabase: SupabaseService, private toast: ToastService) {}

  ngOnInit() {
    this.load();
    this.supabase.getArticleCategories().then((c) => this.categories.set(c));
    this.refreshHomeCount();
  }

  async refreshHomeCount() {
    const [count, max] = await Promise.all([this.supabase.getHomeArticlesCount(), this.supabase.getMaxArticleHomeOrder()]);
    this.homeCount.set(count);
    this.maxHomeOrder.set(max);
  }

  ngOnDestroy() {
    clearTimeout(this.searchTimeout);
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.showForm()) this.cancel();
    else if (this.confirmId()) this.cancelDelete();
  }

  async load(): Promise<void> {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.loadError.set(null);

    const from = this.page() * PAGE_SIZE;
    const { data, error, count } = await this.supabase.adminSearchArticles({
      query: this.query(),
      sortOrder: this.sortOrder(),
      category: this.category(),
      noCover: this.noCoverOnly(),
      from,
      to: from + PAGE_SIZE - 1,
    });
    if (seq !== this.loadSeq) return;

    if (error?.code === 'PGRST103' && this.page() > 0) {
      this.page.set(0);
      return this.load();
    }

    this.loading.set(false);
    if (error) {
      this.articles.set([]);
      this.total.set(0);
      this.loadError.set(describeError(error));
      return;
    }
    this.articles.set((data as Article[]) ?? []);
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

  setCategory(c: string) {
    this.category.set(c);
    this.page.set(0);
    this.load();
  }

  toggleNoCover() {
    this.noCoverOnly.update((v) => !v);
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

  hasFilters() {
    return !!this.query() || !!this.category() || this.noCoverOnly();
  }

  clearFilters() {
    this.query.set('');
    this.category.set('');
    this.noCoverOnly.set(false);
    this.page.set(0);
    this.load();
  }

  asHomeOrder(a: Article): number | null {
    return a.home_order ?? null;
  }

  fmt(iso?: string) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('ar-TN', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  askDelete(id: string) {
    this.confirmId.set(id);
  }
  cancelDelete() {
    this.confirmId.set(null);
  }

  async confirmDelete(id: string) {
    this.deleting.set(true);
    const target = this.articles().find((a) => a.id === id);
    const { error } = await this.supabase.deleteArticle(id);
    this.deleting.set(false);
    this.confirmId.set(null);
    if (error) return this.toast.error(describeError(error));
    this.supabase.logActivity('article.delete', target?.title);
    this.toast.success('تم حذف المقال.');
    await this.load();
    await this.refreshHomeCount();
  }

  private setForm(f: ArticleForm) {
    this.form.set(f);
    this.initial.set(JSON.stringify(f));
  }

  openNew() {
    this.setForm(emptyForm());
    this.showForm.set(true);
  }

  openEdit(a: Article) {
    const order = a.home_order ?? null;
    this.setForm({
      id: a.id,
      title: a.title,
      excerpt: a.excerpt,
      category: a.category ?? '',
      cover_url: a.cover_url ?? '',
      content: a.content ?? '',
      onHome: order != null,
      home_order: order,
    });
    this.showForm.set(true);
    this.refreshHomeCount();
  }

  // homepage shows exactly 5 slots — block turning a 6th one on
  canAddToHome = computed(() => this.form().onHome || this.homeCount() < 5);

  toggleOnHome() {
    if (!this.canAddToHome()) return;
    this.form.update((f) => ({
      ...f,
      onHome: !f.onHome,
      home_order: !f.onHome ? (f.home_order ?? this.maxHomeOrder() + 1) : null,
    }));
  }

  cancel() {
    if (this.dirty() && !confirm('لديك تغييرات غير محفوظة. هل تريد تجاهلها؟')) return;
    this.showForm.set(false);
  }

  updateForm<K extends keyof ArticleForm>(key: K, value: ArticleForm[K]) {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  async onCoverFile(ev: Event) {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toast.error('الملف المختار ليس صورة.');
      return;
    }
    this.uploadingCover.set(true);
    const { url, error } = await this.supabase.uploadArticleCover(file);
    this.uploadingCover.set(false);
    if (error || !url) {
      this.toast.error(describeError(error));
      return;
    }
    this.updateForm('cover_url', url);
  }

  async save() {
    const f = this.form();
    if (!f.title.trim()) return this.toast.error('العنوان مطلوب.');
    if (!f.excerpt.trim()) return this.toast.error('الملخّص القصير مطلوب.');

    this.saving.set(true);
    const payload: ArticlePayload = {
      title: f.title.trim(),
      excerpt: f.excerpt.trim(),
      category: f.category.trim(),
      cover_url: f.cover_url.trim(),
      content: f.content.trim(),
      home_order: f.onHome ? Math.max(1, Math.round(Number(f.home_order) || 1)) : null,
    };

    const { error } = f.id
      ? await this.supabase.updateArticle(f.id, payload)
      : await this.supabase.createArticle(payload);

    this.saving.set(false);
    if (error) return this.toast.error(describeError(error));

    this.supabase.logActivity(f.id ? 'article.update' : 'article.create', f.title.trim());
    this.showForm.set(false);
    this.toast.success(f.id ? 'تم حفظ التعديلات.' : 'تم نشر المقال.');
    await this.load();
    await this.refreshHomeCount();
  }
}