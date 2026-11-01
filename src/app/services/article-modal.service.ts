import { Injectable, signal } from '@angular/core';
import { Article } from '../models/content.model';

@Injectable({ providedIn: 'root' })
export class ArticleModalService {
  openArticle = signal<Article | null>(null);
  open(article: Article) { this.openArticle.set(article); }
  close() { this.openArticle.set(null); }
}
