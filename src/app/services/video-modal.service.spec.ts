import { TestBed } from '@angular/core/testing';

import { VideModalService } from './vide-modal.service';

describe('VideModalService', () => {
  let service: VideModalService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(VideModalService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
