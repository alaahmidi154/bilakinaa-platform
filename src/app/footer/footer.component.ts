import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChatWidgetService } from '../services/chat-widget.service';
import { SiteSettingsService } from '../services/sitesettings.service';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './footer.component.html',
})
export class FooterComponent implements OnInit {
  year = new Date().getFullYear();

  constructor(public chatWidget: ChatWidgetService, public siteSettings: SiteSettingsService) {}

  ngOnInit() {
    this.siteSettings.ensureLoaded();
  }
}