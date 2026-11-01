import { Component } from '@angular/core';
import { ArticleModalService } from '../services/article-modal.service';

@Component({
  selector: 'app-article-modal',
  standalone: true,
  templateUrl: './article-modal.component.html',
})
export class ArticleModalComponent {
  constructor(public modal: ArticleModalService) {}
}