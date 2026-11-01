import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class VideoModalService {
  openId = signal<string | null>(null);
  open(youtubeId: string) { this.openId.set(youtubeId); }
  close() { this.openId.set(null); }
}