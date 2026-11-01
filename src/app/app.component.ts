import { Component, OnInit, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './header/header.component';
import { FooterComponent } from './footer/footer.component';
import { ChatbotComponent } from './chatbot/chatbot.component';
import { VideoModalComponent } from './video-modal/video-modal.component';
import { ArticleModalComponent } from './article-modal/article-modal.component';
import { UiStateService } from './services/ui-state.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, FooterComponent, ChatbotComponent, VideoModalComponent, ArticleModalComponent],
  templateUrl: './app.component.html',
})
export class AppComponent implements OnInit {
  loaded = signal(false);

  constructor(public ui: UiStateService) {}

  ngOnInit() {
    // A tick after first paint, so the fade is visible instead of instant
    requestAnimationFrame(() => this.loaded.set(true));
  }
}