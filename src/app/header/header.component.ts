import { Component, HostListener, computed, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { UiStateService } from '../services/ui-state.service';
import { ChatWidgetService } from '../services/chat-widget.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.component.html',
})
export class HeaderComponent {
  menuOpen = signal(false);
  scrolled = signal(false);
  isSolid = computed(() => this.scrolled() || !this.ui.transparentHeader());

 links = [
  { path: '/', fragment: undefined, label: 'الرئيسية' },
  { path: '/videos', fragment: undefined, label: 'فيديواتنا' },
  { path: '/articles', fragment: undefined, label: 'مقالاتنا' },
  { path: '/', fragment: 'about', label: 'من نحن' },
  { path: '/', fragment: 'faq', label: 'الاسئلة المتداولة' },
];

  constructor(public ui: UiStateService , public chatWidget: ChatWidgetService) {}

  @HostListener('window:scroll')
  onScroll() {
    this.scrolled.set(window.scrollY > 8);
  }
}