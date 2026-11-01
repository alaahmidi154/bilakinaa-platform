import { Injectable, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';

export interface SiteSettings {
  about_text: string;
  contact_email: string;
  facebook_url: string;
  twitter_url: string;
  youtube_url: string;
}

const empty: SiteSettings = { about_text: '', contact_email: '', facebook_url: '', twitter_url: '', youtube_url: '' };

// Read-only, loaded once and shared by the public footer. There is no admin UI for
// editing these values; they are changed directly in the `site_settings` table.
// NOTE: the `twitter_url` column must exist in that table (see the SQL in the review notes).
@Injectable({ providedIn: 'root' })
export class SiteSettingsService {
  settings = signal<SiteSettings>(empty);
  loaded = signal(false);
  private loading = false;

  constructor(private supabase: SupabaseService) {}

  async ensureLoaded() {
    if (this.loaded() || this.loading) return;
    this.loading = true;
    try {
      const { data, error } = await this.supabase.getSiteSettings();
      // On failure keep the empty defaults (the footer simply hides the links)
      // and leave `loaded` false so a later call can retry.
      if (error) return;
      this.settings.set({
        about_text: data?.['about_text'] ?? '',
        contact_email: data?.['contact_email'] ?? '',
        facebook_url: data?.['facebook_url'] ?? '',
        twitter_url: data?.['twitter_url'] ?? '',
        youtube_url: data?.['youtube_url'] ?? '',
      });
      this.loaded.set(true);
    } finally {
      this.loading = false;
    }
  }
}
