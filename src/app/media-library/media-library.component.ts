import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { SupabaseService } from '../services/supabase.service';
import { VideoModalService } from '../services/video-modal.service';
import { ArticleModalService } from '../services/article-modal.service';
import { Article, VideoItem } from '../models/content.model';
import { RevealDirective } from '../directives/reveal.directive';

type Tab = 'videos' | 'articles';
type SortOrder = 'newest' | 'oldest';
const PAGE_SIZE = 12;

@Component({
  selector: 'app-media-library',
  standalone: true,
  imports: [FormsModule, RevealDirective],
  templateUrl: './media-library.component.html',
})
export class MediaLibraryComponent implements OnInit, OnDestroy {
  activeTab = signal<Tab>('videos');
  sortOrder = signal<SortOrder>('newest');
  query = signal('');

  videos = signal<VideoItem[]>([]);
  articles = signal<Article[]>([]);
  totalCount = signal(0);
  offset = signal(0);
  loading = signal(true);
  loadError = signal(false);

  
  private searchTimeout?: ReturnType<typeof setTimeout>;

  hasMore = () => this.offset() < this.totalCount();

  constructor(
    private supabase: SupabaseService,
    public videoModal: VideoModalService,
    public articleModal: ArticleModalService,
    private route: ActivatedRoute
  ) {}

  ngOnInit() {
    const tabFromRoute = this.route.snapshot.data['tab'] as Tab | undefined;
    if (tabFromRoute) this.activeTab.set(tabFromRoute);
    this.loadPage(true);
  }

  ngOnDestroy() {
    clearTimeout(this.searchTimeout);
  }

  switchTab(tab: Tab) {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    this.loadPage(true);
  }

  setSortOrder(order: SortOrder) {
    if (this.sortOrder() === order) return;
    this.sortOrder.set(order);
    this.loadPage(true);
  }

  onSearchInput(value: string) {
    this.query.set(value);
    clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => this.loadPage(true), 350);
  }

  // Bumped on every request so a slow, outdated response can be recognised and dropped.
  private loadSeq = 0;

  async loadPage(reset: boolean) {
    const seq = ++this.loadSeq;
    // Capture the tab NOW: the user may switch tabs while the request is in flight.
    const tab = this.activeTab();
    if (reset) {
      this.offset.set(0);
      this.videos.set([]);
      this.articles.set([]);
    }
    this.loading.set(true);
    this.loadError.set(false);

    const from = this.offset();
    const to = from + PAGE_SIZE - 1;
    const opts = { query: this.query(), sortOrder: this.sortOrder(), from, to };

    const { data, error, count } =
      tab === 'videos'
        ? await this.supabase.searchVideos(opts)
        : await this.supabase.searchArticles(opts);

    // A newer request has started since: its result is the one that matters.
    if (seq !== this.loadSeq) return;
    this.loading.set(false);

    if (error) {
      console.error(error);
      this.loadError.set(true);
      return;
    }

    this.totalCount.set(count ?? 0);
    this.offset.set(to + 1);

    if (tab === 'videos') {
      this.videos.update((v) => [...v, ...((data as VideoItem[]) ?? [])]);
    } else {
      this.articles.update((a) => [...a, ...((data as Article[]) ?? [])]);
    }
  }

  loadMore() {
    this.loadPage(false);
  }

  sortMenuOpen = signal(false);

toggleSortMenu() {
  this.sortMenuOpen.update((v) => !v);
}

selectSort(order: SortOrder) {
  this.sortMenuOpen.set(false);
  this.setSortOrder(order);
}
}