import { TestBed } from '@angular/core/testing';

import { ArticleModalService } from './article-modal.service';

describe('ArticleModalService', () => {
  let service: ArticleModalService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ArticleModalService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
