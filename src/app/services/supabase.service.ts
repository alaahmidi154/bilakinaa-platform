import { Injectable } from '@angular/core';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { environment } from '../environments/environment';
import { BehaviorSubject } from 'rxjs';
import { ArticlePayload } from '../models/content.model';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  
  readonly client: SupabaseClient = createClient(
    environment.supabaseUrl,
    environment.supabaseAnonKey
  );

  private currentUser$ = new BehaviorSubject<User | null>(null);
  readonly user$ = this.currentUser$.asObservable();

  constructor() {
    // On app load, check if a session already exists (e.g. page refresh)
    this.client.auth.getUser().then(({ data }) => this.currentUser$.next(data.user ?? null));
    // Keep this in sync any time login/logout happens anywhere in the app
    this.client.auth.onAuthStateChange((_e, session) => this.currentUser$.next(session?.user ?? null));
  }

  signIn(email: string, password: string) {
    return this.client.auth.signInWithPassword({ email, password });
  }
  signOut() {
    return this.client.auth.signOut();
  }

  getArticles() {
    return this.client.from('articles').select('*').order('published_at', { ascending: false });
  }
  getVideos() {
    return this.client.from('videos').select('*').order('published_at', { ascending: false });
  }
  getComplaints() {
  return this.client
    .from('complaints')
    .select('*')
    .order('created_at', { ascending: false });
}

  submitComplaint(payload: { name: string; email: string; subject: string; message: string; attachment_path?: string }) {
  return this.client.from('complaints').insert(payload);
}

  getFaqs() {
  return this.client.from('faqs').select('*').order('sort_order', { ascending: true });
}
uploadAttachment(file: File) {
  const path = `${crypto.randomUUID()}-${file.name}`;
  return this.client.storage.from('complaint-attachments').upload(path, file);
}

getAttachmentUrl(path: string) {
  // Valid for 1 hour — enough time for an admin to open it from the dashboard
  return this.client.storage.from('complaint-attachments').createSignedUrl(path, 60 * 60);
}

searchVideos(opts: { query: string; sortOrder: 'newest' | 'oldest'; from: number; to: number }) {
  let req = this.client
    .from('videos')
    .select('*', { count: 'exact' })
    .order('published_at', { ascending: opts.sortOrder === 'oldest' })
    .range(opts.from, opts.to);

  if (opts.query.trim()) {
    const q = opts.query.trim();
    req = req.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
  }
  return req;
}

searchArticles(opts: { query: string; sortOrder: 'newest' | 'oldest'; from: number; to: number }) {
  let req = this.client
    .from('articles')
    .select('*', { count: 'exact' })
    .order('published_at', { ascending: opts.sortOrder === 'oldest' })
    .range(opts.from, opts.to);

  if (opts.query.trim()) {
    const q = opts.query.trim();
    req = req.or(`title.ilike.%${q}%,excerpt.ilike.%${q}%`);
  }
  return req;
}

// Videos
updateVideo(id: string, payload: Partial<{ youtube_id: string; title: string; description: string; featured: boolean; hero_order: number | null; hero_subtitle: string | null }>) {
  return this.client.from('videos').update(payload).eq('id', id);
}
deleteVideo(id: string) {
  return this.client.from('videos').delete().eq('id', id);
}

// Articles
createArticle(payload: ArticlePayload) {
  return this.client.from('articles').insert(payload);
}
updateArticle(id: string, payload: Partial<ArticlePayload>) {
  return this.client.from('articles').update(payload).eq('id', id);
}
deleteArticle(id: string) {
  return this.client.from('articles').delete().eq('id', id);
}

// Complaints
updateComplaintStatus(id: string, status: 'pending' | 'done') {
  return this.client.from('complaints').update({ status }).eq('id', id);
}

// Account
updatePassword(newPassword: string) {
  return this.client.auth.updateUser({ password: newPassword });
}

async getVideosCount() {
  const { count } = await this.client.from('videos').select('*', { count: 'exact', head: true });
  return count ?? 0;
}
async getArticlesCount() {
  const { count } = await this.client.from('articles').select('*', { count: 'exact', head: true });
  return count ?? 0;
}
async getPendingComplaintsCount() {
  const { count } = await this.client.from('complaints').select('*', { count: 'exact', head: true }).eq('status', 'pending');
  return count ?? 0;
}




  // Makes a search box value safe inside a PostgREST .or() filter
  // (a comma or bracket typed by the admin would otherwise cause a 400)
  private cleanQuery(q: string) {
    return q.replace(/[%,()*\\]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // ---------- Admin: videos ----------
  adminSearchVideos(opts: {
    query: string;
    sortOrder: 'newest' | 'oldest';
    filter: 'all' | 'hero' | 'featured';
    from: number;
    to: number;
  }) {
    let req = this.client.from('videos').select('*', { count: 'exact' });

    if (opts.filter === 'hero') {
      req = req.not('hero_order', 'is', null).order('hero_order', { ascending: true });
    } else {
      if (opts.filter === 'featured') req = req.eq('featured', true);
      req = req.order('published_at', { ascending: opts.sortOrder === 'oldest' });
    }

    const q = this.cleanQuery(opts.query);
    if (q) req = req.or(`title.ilike.%${q}%,description.ilike.%${q}%`);

    return req.range(opts.from, opts.to);
  }

  // Creates a video and returns the new row's id
  adminCreateVideo(payload: Record<string, unknown>) {
    return this.client.from('videos').insert(payload).select('id').single();
  }

  async getFeaturedVideo(): Promise<{ id: string; title: string } | null> {
    const { data, error } = await this.client.from('videos').select('id,title').eq('featured', true).limit(1);
    return error ? null : (data?.[0] ?? null);
  }

  async getMaxHeroOrder(): Promise<number> {
    const { data, error } = await this.client
      .from('videos')
      .select('hero_order')
      .not('hero_order', 'is', null)
      .order('hero_order', { ascending: false })
      .limit(1);
    return error ? 0 : (data?.[0]?.hero_order ?? 0);
  }

  /** Another video already sitting in this carousel position, if any. */
  async getVideoAtHeroOrder(order: number, excludeId: string | null): Promise<{ id: string; title: string } | null> {
    let req = this.client.from('videos').select('id,title').eq('hero_order', order).limit(1);
    if (excludeId) req = req.neq('id', excludeId);
    const { data, error } = await req;
    return error ? null : (data?.[0] ?? null);
  }

  // Only one video may be "most watched": call after saving the new one
  clearFeaturedExcept(id: string) {
    return this.client.from('videos').update({ featured: false }).eq('featured', true).neq('id', id);
  }

  // ---------- Admin: articles ----------
  adminSearchArticles(opts: {
    query: string;
    sortOrder: 'newest' | 'oldest';
    category: string;
    noCover: boolean;
    from: number;
    to: number;
  }) {
    let req = this.client
      .from('articles')
      .select('*', { count: 'exact' })
      .order('published_at', { ascending: opts.sortOrder === 'oldest' });

    if (opts.category) req = req.eq('category', opts.category);
    if (opts.noCover) req = req.or('cover_url.is.null,cover_url.eq.');

    const q = this.cleanQuery(opts.query);
    if (q) req = req.or(`title.ilike.%${q}%,excerpt.ilike.%${q}%,category.ilike.%${q}%`);

    return req.range(opts.from, opts.to);
  }

  async getArticleCategories(): Promise<string[]> {
    const { data } = await this.client.from('articles').select('category').not('category', 'is', null).limit(1000);
    const set = new Set<string>();
    for (const row of data ?? []) {
      const c = (row as { category: string | null }).category?.trim();
      if (c) set.add(c);
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'ar'));
  }

  // Needs a PUBLIC bucket named "article-covers" (see optional.sql)
  async uploadArticleCover(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg';
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await this.client.storage.from('article-covers').upload(path, file, { cacheControl: '31536000' });
    if (error) return { url: null as string | null, error };
    const { data } = this.client.storage.from('article-covers').getPublicUrl(path);
    return { url: data.publicUrl as string | null, error: null };
  }

  // ---------- Admin: site settings + account ----------
  getSiteSettings() {
    return this.client.from('site_settings').select('*').eq('id', 1).maybeSingle();
  }

  signOutEverywhere() {
    return this.client.auth.signOut({ scope: 'global' });
  }


  resetPasswordForEmail(email: string) {
    return this.client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  }



  // ---------- Activity log ----------
  async logActivity(action: string, detail?: string) {
    const email = (await this.client.auth.getUser()).data.user?.email ?? null;
    // fire-and-forget: a logging failure should never block the actual save/delete
    this.client.from('admin_activity_log').insert({ actor_email: email, action, detail: detail ?? null }).then();
  }

  getActivityLog(limit = 30) {
    return this.client
      .from('admin_activity_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
  }

  // ---------- Homepage article picks ----------
  getHomeArticles() {
    return this.client
      .from('articles')
      .select('*')
      .not('home_order', 'is', null)
      .order('home_order', { ascending: true })
      .limit(5);
  }

  async getMaxArticleHomeOrder(): Promise<number> {
    const { data, error } = await this.client
      .from('articles')
      .select('home_order')
      .not('home_order', 'is', null)
      .order('home_order', { ascending: false })
      .limit(1);
    return error ? 0 : (data?.[0]?.home_order ?? 0);
  }

  async getHomeArticlesCount(): Promise<number> {
    const { count } = await this.client.from('articles').select('*', { count: 'exact', head: true }).not('home_order', 'is', null);
    return count ?? 0;
  }


}