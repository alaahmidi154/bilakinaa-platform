import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class UiStateService {
  transparentHeader = signal(false);
  headerVisible = signal(true);
  hideChrome = signal(false);
}