import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  type: 'success' | 'error';
  text: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  toasts = signal<Toast[]>([]);
  private nextId = 1;

  success(text: string) {
    this.push('success', text, 3500);
  }

  // errors stay longer so there's time to read them
  error(text: string) {
    this.push('error', text, 8000);
  }

  dismiss(id: number) {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private push(type: Toast['type'], text: string, ms: number) {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, type, text }]);
    setTimeout(() => this.dismiss(id), ms);
  }
}

// Turns a Supabase/PostgREST error into a message that says what to fix.
export function describeError(e: { code?: string; message?: string } | null | undefined): string {
  if (!e) return 'حدث خطأ غير متوقع.';
  const msg = e.message ?? '';

  const col = msg.match(/Could not find the '([^']+)' column/);
  if (col) {
    return `العمود «${col[1]}» غير موجود في الجدول. تأكد من اسمه في Supabase → Table Editor (مثلًا featured أو is_featured) وطابق الكود معه.`;
  }
  if (e.code === '23505') return 'هذا العنصر موجود مسبقًا (قيمة مكررة).';
  if (e.code === '42501' || /row-level security/i.test(msg)) {
    return 'ليست لديك صلاحية لهذه العملية. سجّل الدخول من جديد وتأكد من سياسات RLS في Supabase.';
  }
  if (e.code === '42P01' || e.code === 'PGRST205') {
    return 'الجدول غير موجود في قاعدة البيانات. شغّل ملف SQL المرفق في Supabase.';
  }
  if (/Bucket not found/i.test(msg)) {
    return 'لم يتم إنشاء bucket باسم article-covers في Supabase → Storage (يجب أن يكون Public).';
  }
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'تعذّر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.';

  return msg || 'حدث خطأ غير متوقع.';
}