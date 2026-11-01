import { Component, OnInit, computed, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { SupabaseService } from '../../../services/supabase.service';
import { ToastService, describeError } from '../../../services/toast.service';

interface ComplaintRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'pending' | 'done';
  created_at: string;
  attachment_path?: string;
}

@Component({
  selector: 'app-dashboard-complaints',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './complaints.component.html',
})
export class DashboardComplaintsComponent implements OnInit {
  complaints = signal<ComplaintRow[]>([]);
  loading = signal(true);
  loadError = signal<string | null>(null);
  /** Id of the complaint whose status is being changed (blocks double-clicks). */
  busyId = signal<string | null>(null);
  filter = signal<'all' | 'pending' | 'done'>('all');

  visible = computed(() => {
    const f = this.filter();
    const list = this.complaints();
    return f === 'all' ? list : list.filter((c) => c.status === f);
  });

  constructor(private supabase: SupabaseService, private toast: ToastService) {}

  async ngOnInit() {
    await this.load();
  }

  async load() {
    this.loading.set(true);
    this.loadError.set(null);
    const { data, error } = await this.supabase.getComplaints();
    this.loading.set(false);
    if (error) {
      // Without this, a failed request looked identical to "no complaints yet".
      this.loadError.set(describeError(error));
      return;
    }
    this.complaints.set((data as ComplaintRow[]) ?? []);
  }

  setFilter(f: 'all' | 'pending' | 'done') {
    this.filter.set(f);
  }

  async toggleStatus(c: ComplaintRow) {
    if (this.busyId()) return;
    const newStatus: 'pending' | 'done' = c.status === 'done' ? 'pending' : 'done';
    this.busyId.set(c.id);
    const { error } = await this.supabase.updateComplaintStatus(c.id, newStatus);
    this.busyId.set(null);
    if (error) {
      this.toast.error(describeError(error));
      return;
    }
    this.complaints.update((list) => list.map((x) => (x.id === c.id ? { ...x, status: newStatus } : x)));
    this.supabase.logActivity('complaint.status', `${c.subject} -> ${newStatus === 'done' ? 'مكتملة' : 'قيد المراجعة'}`);
  }

  async viewAttachment(path: string) {
    // Browsers only allow window.open() during the click itself; after an `await`
    // it is frequently blocked as a pop-up. Open the tab first, point it later.
    const tab = window.open('', '_blank');
    const { data, error } = await this.supabase.getAttachmentUrl(path);
    if (error || !data) {
      tab?.close();
      this.toast.error(error ? describeError(error) : 'تعذّر فتح المرفق.');
      return;
    }
    if (!tab) {
      // The browser refused to open the tab at all.
      this.toast.error('منع المتصفح فتح نافذة جديدة. اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.');
      return;
    }
    tab.opener = null;
    tab.location.href = data.signedUrl;
  }
}
