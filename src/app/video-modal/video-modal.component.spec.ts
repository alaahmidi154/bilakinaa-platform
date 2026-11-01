import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VideModalComponent } from './video-modal.component';

describe('VideModalComponent', () => {
  let component: VideModalComponent;
  let fixture: ComponentFixture<VideModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VideModalComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VideModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
