import { Component, computed } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { VideoModalService } from '../services/video-modal.service';

@Component({
  selector: 'app-video-modal',
  standalone: true,
  templateUrl: './video-modal.component.html',
})
export class VideoModalComponent {
  constructor(public modal: VideoModalService, private sanitizer: DomSanitizer) {}

  embedUrl = computed(() => {
    const id = this.modal.openId();
    return id
      ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`)
      : null;
  });
}