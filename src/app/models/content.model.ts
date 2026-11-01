export interface Article {
  id: string;
  title: string;
  excerpt: string;
  category?: string;
  cover_url?: string;
  content?: string;
  published_at: string;
  /** Home-page display slot (1-5), or null when the article isn't picked. */
  home_order?: number | null;
}

/** What the admin form sends when creating or editing an article. */
export interface ArticlePayload {
  title: string;
  excerpt: string;
  category: string;
  cover_url: string;
  content: string;
  home_order: number | null;
}

export interface VideoItem {
  id: string;
  youtube_id: string;
  title: string;
  description: string;
  featured: boolean;
  hero_order: number | null;
  hero_subtitle: string | null;
  published_at?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sort_order: number;
}