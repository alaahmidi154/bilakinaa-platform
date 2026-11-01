
import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { UiStateService } from '../services/ui-state.service';
import { SupabaseService } from '../services/supabase.service';
import { Article, FaqItem, VideoItem } from '../models/content.model';
import { RouterLink } from '@angular/router';
import { RevealDirective } from '../directives/reveal.directive';


interface HeroSlide {
  youtubeId: string;
  subtitle: string;
  title: string;
  body: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports:[RouterLink, RevealDirective ],
  templateUrl: './home.component.html',
})
export class HomeComponent implements OnInit, OnDestroy {
  // ---------- Hero carousel ----------
  activeSlide = signal(0);
  playingIndex = signal<number | null>(null);
  private timer?: ReturnType<typeof setInterval>;

  heroSlides = computed(() =>
  this.videos()
    .filter((v) => v.hero_order != null)
    .sort((a, b) => (a.hero_order! - b.hero_order!))
);


  // ---------- Real content from Supabase ----------
  videos = signal<VideoItem[]>([]);
  articles = signal<Article[]>([]);
  faqs = signal<FaqItem[]>([]);
  openFaqIndex = signal<number | null>(0);

  featuredVideo = computed(() => this.videos().find((v) => v.featured) ?? this.videos()[0] ?? null);

  // ---------- Static "about" content ----------
  aboutCards = [
    { title: 'قصتنا', body: 'انطلقنا سنة 2011 بمبادرة من صحفيين شباب رأوا فراغًا في التغطية الاستقصائية المستقلة بالمنطقة.' },
    { title: 'رؤيتنا', body: 'إعلام يُحاسب لا يُجامل، ويمنح المواطن أدوات لفهم القرارات التي تمسّ حياته اليومية.' },
    { title: 'القيم', body: 'الدقة، حماية المصدر، الاستقلالية عن أي تمويل سياسي، والشفافية الكاملة في منهجية العمل.' },
  ];

  constructor(
    private ui: UiStateService,
    private sanitizer: DomSanitizer,
    private supabase: SupabaseService
  ) {}

  async ngOnInit() {
    this.ui.transparentHeader.set(true);
    this.startAutoplay();
    await this.loadVideos();
    await this.loadArticles();
    await this.loadFaqs();
  }

  ngOnDestroy() {
    this.ui.transparentHeader.set(false);
    this.ui.headerVisible.set(true);
    clearInterval(this.timer);
  }

  // ---------- Hero methods ----------
  startAutoplay() {
  this.timer = setInterval(() => {
    if (this.playingIndex() === null && this.heroSlides().length > 0) {
      this.activeSlide.set((this.activeSlide() + 1) % this.heroSlides().length);
    }
  }, 6000);
}

currentEmbedUrl = computed<SafeResourceUrl | null>(() => {
  const i = this.playingIndex();
  const slides = this.heroSlides();
  if (i === null || !slides[i]) return null;
  const url = `https://www.youtube-nocookie.com/embed/${slides[i].youtube_id}?autoplay=1&rel=0&modestbranding=1`;
  return this.sanitizer.bypassSecurityTrustResourceUrl(url);
});

  goToSlide(i: number) {
    this.activeSlide.set(i);
    this.stop();
  }

  play(i: number) {
    this.playingIndex.set(i);
    this.ui.headerVisible.set(false);
  }

  stop() {
    this.playingIndex.set(null);
    this.ui.headerVisible.set(true);
  }

  thumbnailUrl(id: string): string {
    return `https://img.youtube.com/vi/${id}/maxresdefault.jpg`;
  }

  // ---------- Data loading (kept separate, so one failing table doesn't hide the others) ----------
  async loadVideos() {
    const { data, error } = await this.supabase.getVideos();
    if (error) {
      console.error('Failed to load videos:', error);
      return;
    }
    this.videos.set(data ?? []);
  }

// ─────────────────────────────────────────────────────────────
// REPLACE this method in src/app/home/home.component.ts
// (it currently shows the 5 most recent articles regardless of
//  the admin's picks — this makes it use the picks, with recent
//  articles as a fallback so the section is never empty)
// ─────────────────────────────────────────────────────────────

  async loadArticles() {
    const { data, error } = await this.supabase.getHomeArticles();
    if (error) {
      console.error('Failed to load articles:', error);
      return;
    }
    if (data && data.length > 0) {
      this.articles.set(data);
      return;
    }
    // nothing picked in the dashboard yet — fall back to the latest 5
    const fallback = await this.supabase.getArticles();
    if (!fallback.error) this.articles.set((fallback.data ?? []).slice(0, 5));
  }
  
  async loadFaqs() {
    const { data, error } = await this.supabase.getFaqs();
    if (error) {
      console.error('Failed to load faqs:', error);
      return;
    }
    this.faqs.set(data ?? []);
  }

  toggleFaq(i: number) {
    this.openFaqIndex.set(this.openFaqIndex() === i ? null : i);
  }
  prevSlide() {
  const i = (this.activeSlide() - 1 + this.heroSlides.length) % this.heroSlides.length;
  this.goToSlide(i);
}

nextSlide() {
  const i = (this.activeSlide() + 1) % this.heroSlides.length;
  this.goToSlide(i);
}
stats = [
  { value: '1.6', suffix: 'مليون', label: 'متابعون', detail: 'متابع مخلص من مختلف البلدان على قناتنا على اليوتيوب' },
  { value: '23', suffix: '+', label: 'بلدان', detail: 'تتابع برنامجنا: تونس الجزائر ليبيا الاتحاد الأوروبي كندا الولايات المتحدة الأمريكية' },
  { value: '8', suffix: '+', label: 'سنوات', detail: 'من العمل الصحفي المستقل' },
];

}
