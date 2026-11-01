import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../services/supabase.service';
import { ChatWidgetService } from '../services/chat-widget.service';

interface ChatStep {
  key: 'name' | 'email' | 'subject' | 'message';
  question: string;
  placeholder: string;
  type: 'text' | 'email' | 'textarea';
  // returns an error message, or null if the value is acceptable
  validate: (value: string) => string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// needs at least 2 letters (Arabic or Latin), not just symbols/numbers/repeated chars
const NAME_RE = /^(?=.*(\p{L}.*){2,})[\p{L}\s.'-]{2,60}$/u;

const steps: ChatStep[] = [
  {
    key: 'name', question: 'أهلًا 👋 ما اسمك الكامل؟', placeholder: 'اسمك هنا', type: 'text',
    validate: (v) => (NAME_RE.test(v.trim()) ? null : 'الرجاء إدخال اسم حقيقي (حرفان على الأقل، بدون أرقام أو رموز).'),
  },
  {
    key: 'email', question: 'وما بريدك الإلكتروني؟', placeholder: 'name@email.com', type: 'email',
    validate: (v) => (EMAIL_RE.test(v.trim()) ? null : 'هذا لا يبدو بريدًا إلكترونيًا صالحًا.'),
  },
  {
    key: 'subject', question: 'موضوع رسالتك بإيجاز؟', placeholder: 'مثال: فساد إداري', type: 'text',
    validate: (v) => (v.trim().length >= 4 ? null : 'اكتب موضوعًا أوضح قليلًا (4 أحرف على الأقل).'),
  },
  {
    key: 'message', question: 'أخبرنا بالتفاصيل — سريّة المصدر مضمونة.', placeholder: 'اكتب هنا...', type: 'textarea',
    validate: (v) => (v.trim().length >= 20 ? null : `أضف بعض التفاصيل لنفهم شكواك (${v.trim().length}/20 حرفًا على الأقل).`),
  },
];

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './chatbot.component.html',
})
export class ChatbotComponent {
  steps = steps;

  currentStepIndex = signal(0);
  furthestStepIndex = signal(0);
  answers = signal<Record<string, string>>({ name: '', email: '', subject: '', message: '' });
  draft = signal('');
  fieldError = signal<string | null>(null);
  submitting = signal(false);
  submitted = signal(false);
  errorMsg = signal<string | null>(null);
  attachedFile = signal<File | null>(null);
  uploading = signal(false);

  currentStep = computed(() => this.steps[this.currentStepIndex()]);
  isLastStep = computed(() => this.currentStepIndex() === this.steps.length - 1);
  isEditing = computed(() => this.currentStepIndex() < this.furthestStepIndex());

  history = computed(() =>
    this.steps.slice(0, this.currentStepIndex()).map((s, i) => ({ index: i, question: s.question, answer: this.answers()[s.key] }))
  );

  constructor(public chat: ChatWidgetService, private supabase: SupabaseService) {}

  onDraftChange(v: string) {
    this.draft.set(v);
    if (this.fieldError()) this.fieldError.set(null); // clear the error as soon as they start fixing it
  }

  async next() {
    const value = this.draft().trim();
    const error = this.currentStep().validate(value);
    if (error) {
      this.fieldError.set(error);
      return;
    }

    this.answers.update((a) => ({ ...a, [this.currentStep().key]: value }));
    this.draft.set('');
    this.fieldError.set(null);

    if (this.isLastStep()) {
      await this.submit();
      return;
    }

    if (this.isEditing()) {
      this.currentStepIndex.set(this.furthestStepIndex());
    } else {
      this.currentStepIndex.update((i) => i + 1);
      this.furthestStepIndex.set(this.currentStepIndex());
    }
  }

  back() {
    if (this.currentStepIndex() === 0) return;
    this.editStep(this.currentStepIndex() - 1);
  }

  editStep(i: number) {
    this.draft.set(this.answers()[this.steps[i].key]);
    this.fieldError.set(null);
    this.currentStepIndex.set(i);
  }

  async submit() {
    this.submitting.set(true);
    this.errorMsg.set(null);
    const a = this.answers();

    let attachmentPath: string | undefined;
    const file = this.attachedFile();

    if (file) {
      this.uploading.set(true);
      const { data, error: uploadError } = await this.supabase.uploadAttachment(file);
      this.uploading.set(false);
      if (uploadError) {
        this.submitting.set(false);
        this.errorMsg.set('تعذّر رفع الملف، حاول مجددًا.');
        return;
      }
      attachmentPath = data.path;
    }

    const { error } = await this.supabase.submitComplaint({
      name: a['name'],
      email: a['email'],
      subject: a['subject'],
      message: a['message'],
      attachment_path: attachmentPath,
    });
    this.submitting.set(false);
    if (error) { this.errorMsg.set('حدث خطأ، حاول مجددًا.'); return; }
    this.submitted.set(true);
  }

  restart() {
    this.currentStepIndex.set(0);
    this.furthestStepIndex.set(0);
    this.answers.set({ name: '', email: '', subject: '', message: '' });
    this.draft.set('');
    this.fieldError.set(null);
    this.attachedFile.set(null);
    this.submitted.set(false);
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      this.errorMsg.set('الملف كبير جدًا (الحد الأقصى 10 ميغابايت).');
      input.value = '';
      return;
    }
    this.attachedFile.set(file);
    this.errorMsg.set(null);
  }

  removeFile() {
    this.attachedFile.set(null);
  }
}