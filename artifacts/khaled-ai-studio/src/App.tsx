import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, Route, Router as WouterRouter, Switch, useLocation } from 'wouter';
import {
  Activity,
  ArrowUpLeft,
  BarChart3,
  Bell,
  Bot,
  ChevronLeft,
  CircleHelp,
  Clock3,
  FileText,
  FolderKanban,
  GraduationCap,
  Info,
  LayoutDashboard,
  Menu,
  Mic,
  MicOff,
  MoreHorizontal,
  Paperclip,
  PenLine,
  Plus,
  Search,
  Sparkles,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';

declare global {
  interface SpeechRecognitionResultLike {
    [index: number]: { transcript: string };
  }

  interface SpeechRecognitionEventLike {
    results: { [index: number]: SpeechRecognitionResultLike };
  }

  interface SpeechRecognitionLike {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((event: SpeechRecognitionEventLike) => void) | null;
    onend: (() => void) | null;
    onerror: (() => void) | null;
    start: () => void;
    stop: () => void;
  }

  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

type Message = {
  id: number;
  role: 'assistant' | 'user';
  content: string;
  time: string;
  attachment?: { name: string; kind: string };
};

type Attachment = {
  name: string;
  size: number;
  kind: string;
  preview: string;
  mimeType: string;
  data?: string;
};

const queryClient = new QueryClient();
const portraitPath = '/profile_1787466317007.jpg';

const AGENT_SYSTEM_PROMPT = `أنت وكيل ذكي متقدم يعمل داخل تطبيق Khaled AI Studio.
ساعد المستخدم بسرعة ووضوح بالعربية الفصحى واللهجات عند الحاجة. استمع إلى المستخدم صوتياً،
ناقشه، افهم المطلوب، واتخذ الخطوة العملية المناسبة. عند رفع ملف، حلّل محتواه وتخصصه
وأهميته ونقاطه الرئيسية، ثم قدّم شرحاً منظماً ومفصلاً مع أسئلة متابعة عند الحاجة.`;

const initialMessages: Message[] = [
  {
    id: 1,
    role: 'assistant',
    content:
      'أهلًا بك في استوديو خالد. أنا مساعدك الذكي، أستطيع أن أساعدك في مراجعة مشروع، تحليل ملف، أو تحويل فكرتك إلى خطة قابلة للتنفيذ. من أين نبدأ؟',
    time: '09:41',
  },
];

const navItems = [
  { href: '/', label: 'مساحة العمل', note: 'المحادثة الرئيسية', icon: LayoutDashboard },
  { href: '/projects', label: 'مراجعة المشاريع', note: 'ملفاتك وأفكارك', icon: FolderKanban },
  { href: '/students', label: 'خدمات الطلاب', note: 'تعلم بوتيرة أذكى', icon: GraduationCap },
  { href: '/analysis', label: 'تحليل البيانات', note: 'اقرأ ما وراء الأرقام', icon: BarChart3 },
  { href: '/about', label: 'عن خالد', note: 'الرؤية وصاحب الاستوديو', icon: Info },
];

const suggestedPrompts = [
  { label: 'راجع فكرة مشروعي', prompt: 'راجع فكرة مشروعي واسألني عن التفاصيل التي تحتاجها.' },
  { label: 'حلّل ملف بيانات', prompt: 'سأرفق ملف بيانات، ساعدني على فهم أهم الأنماط والنتائج.' },
  { label: 'ابنِ لي خطة تعلم', prompt: 'ابنِ لي خطة تعلم عملية في الذكاء الاصطناعي لمدة شهر.' },
];

function nowTime() {
  return new Intl.DateTimeFormat('ar-SA', { hour: '2-digit', minute: '2-digit' }).format(new Date());
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} كيلوبايت`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} ميغابايت`;
}

async function fileToBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function WorkspaceShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const currentItem = useMemo(
    () => navItems.find((item) => (item.href === '/' ? location === '/' : location.startsWith(item.href))) ?? navItems[0],
    [location],
  );

  useEffect(() => {
    setSidebarOpen(false);
  }, [location]);

  return (
    <div dir="rtl" className="studio-shell noise-overlay flex min-h-[100dvh] flex-col text-foreground md:flex-row">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="إغلاق القائمة"
          data-testid="button-close-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-[#111d2b]/40 backdrop-blur-sm md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-[286px] shrink-0 flex-col border-l border-[#283749] bg-[#111d2b] px-4 py-5 text-[#f5eee4] transition-transform duration-300 md:static md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-2">
          <Link href="/" className="flex items-center gap-3" data-testid="link-brand-home">
            <span className="brand-mark flex h-11 w-11 items-center justify-center rounded-[15px] bg-[#df604f] font-mono text-lg font-bold text-white">خ</span>
            <span>
              <span className="block font-serif text-[15px] font-bold tracking-tight">Khaled AI Studio</span>
              <span className="mt-0.5 block text-[10px] tracking-[0.16em] text-[#a9bdc7]">بِعَوْنِ الله</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            data-testid="button-close-sidebar"
            aria-label="إغلاق القائمة"
            className="rounded-lg p-2 text-[#a9bdc7] transition hover:bg-white/10 hover:text-white md:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.055] p-3">
          <div className="flex items-center gap-3">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#55b7cd] text-[#102033]">
              <Bot size={18} />
              <span className="pulse-dot absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#111d2b] bg-[#df604f]" />
            </span>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-white">المساعد جاهز</p>
              <p data-testid="status-assistant" className="mt-0.5 truncate text-[11px] text-[#a9bdc7]">متصل ويستمع لأفكارك</p>
            </div>
            <Activity size={15} className="mr-auto text-[#55b7cd]" />
          </div>
        </div>

        <nav className="mt-7 flex-1" aria-label="التنقل الرئيسي">
          <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.18em] text-[#718795]">الاستوديو</p>
          <div className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = currentItem.href === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  data-testid={`link-nav-${item.href === '/' ? 'workspace' : item.href.slice(1)}`}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-3 transition ${
                    active ? 'bg-[#df604f] text-white shadow-[0_9px_22px_rgba(223,96,79,.18)]' : 'text-[#aec0c9] hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  <Icon size={18} strokeWidth={active ? 2.4 : 1.8} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold">{item.label}</span>
                    <span className={`mt-0.5 block text-[10px] ${active ? 'text-white/70' : 'text-[#718795]'}`}>{item.note}</span>
                  </span>
                  {active && <ChevronLeft size={15} className="text-white/80" />}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-white/10 pt-4">
          <Link
            href="/about"
            data-testid="link-owner-card"
            className="group flex items-center gap-3 rounded-2xl p-2 transition hover:bg-white/[0.07]"
          >
            <img src={portraitPath} alt="الباشمهندس خالد سلمان" className="h-11 w-11 rounded-xl object-cover object-top ring-2 ring-[#55b7cd]/50" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold text-white">الباشمهندس خالد سلمان</span>
              <span className="mt-1 block truncate text-[10px] text-[#a9bdc7]">مصمم ومطور ذكاء اصطناعي</span>
            </span>
            <ArrowUpLeft size={15} className="text-[#718795] transition group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#55b7cd]" />
          </Link>
          <p className="mt-4 px-2 text-[10px] leading-5 text-[#718795]">نرسم، نبرمج، نسلم.<br />بعون الله.</p>
        </div>
      </aside>

      <main className="min-h-[100dvh] md:mr-0 md:flex-1">
        <header className="sticky top-0 z-20 flex h-[74px] items-center justify-between border-b border-[#dfd4c7]/70 bg-[#f5efe7]/90 px-4 backdrop-blur-xl sm:px-7 lg:px-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              data-testid="button-open-sidebar"
              aria-label="فتح القائمة"
              className="rounded-xl border border-[#d9cabc] bg-[#faf7f3] p-2.5 text-[#25394d] shadow-sm transition hover:-translate-y-0.5 hover:border-[#55b7cd] md:hidden"
            >
              <Menu size={19} />
            </button>
            <div>
              <p data-testid="text-current-section" className="font-serif text-sm font-semibold text-[#17283a]">{currentItem.label}</p>
              <p className="mt-0.5 hidden text-[11px] text-[#7b7b7b] sm:block">{currentItem.note}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button type="button" data-testid="button-search" aria-label="بحث" className="rounded-xl p-2.5 text-[#66717a] transition hover:bg-[#e9e0d6] hover:text-[#17283a]">
              <Search size={18} />
            </button>
            <button type="button" data-testid="button-notifications" aria-label="الإشعارات" className="relative rounded-xl p-2.5 text-[#66717a] transition hover:bg-[#e9e0d6] hover:text-[#17283a]">
              <Bell size={18} />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#df604f]" />
            </button>
            <div className="hidden h-7 w-px bg-[#ddcfc1] sm:block" />
            <Link href="/about" data-testid="link-header-owner" className="flex items-center gap-2.5 rounded-xl p-1.5 transition hover:bg-[#e9e0d6]">
              <img src={portraitPath} alt="صورة خالد سلمان" className="h-8 w-8 rounded-lg object-cover object-top" />
              <span className="hidden text-right sm:block">
                <span className="block text-[11px] font-semibold text-[#17283a]">خالد سلمان</span>
                <span className="block text-[10px] text-[#7b7b7b]">صاحب الاستوديو</span>
              </span>
            </Link>
          </div>
        </header>
        <div className="mx-auto w-full max-w-[1500px] px-4 py-7 sm:px-7 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}

function ChatWorkspace() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [draft, setDraft] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => () => {
    recognitionRef.current?.stop();
  }, []);

  const sendMessage = async (prompt = draft, attachmentOverride?: Attachment | null) => {
    const text = prompt.trim();
    const currentAttachment = attachmentOverride === undefined ? attachment : attachmentOverride;
    if (!text && !currentAttachment) return;
    const messageText = text || 'أرفقت ملفًا للتحليل. ألقِ نظرة أولية ووجّهني إلى الخطوة التالية.';
    const userMessage: Message = {
      id: Date.now(),
      role: 'user',
      content: messageText,
      time: nowTime(),
      attachment: currentAttachment ? { name: currentAttachment.name, kind: currentAttachment.kind } : undefined,
    };
    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);
    setDraft('');
    setAttachment(null);
    setIsLoading(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            ...messages.map(({ role, content }) => ({ role, content })),
            { role: userMessage.role, content: userMessage.content },
          ],
          attachment: currentAttachment
            ? {
                name: currentAttachment.name,
                kind: currentAttachment.kind,
                content: currentAttachment.preview,
                mimeType: currentAttachment.mimeType,
                data: currentAttachment.data,
              }
            : null,
        }),
      });
      const payload = await response.json().catch(() => null) as { content?: string; provider?: string; error?: string } | null;
      if (!response.ok || !payload?.content) {
        throw new Error(payload?.error || 'لم يصل رد من الوكيل.');
      }
      const assistantMessage: Message = {
        id: Date.now() + 1,
        role: 'assistant',
        content: payload.content,
        time: nowTime(),
      };
      setMessages((previous) => [...previous, assistantMessage]);
      setVoiceNotice(payload.provider ? `تم الرد عبر ${payload.provider}.` : '');
      speakMessage(assistantMessage);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'تعذر الاتصال بالوكيل.';
      setVoiceNotice(errorMessage);
      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: `تعذر إكمال الرد الآن: ${errorMessage}\n\nتحقق من اتصال المزود أو المفاتيح ثم حاول مرة أخرى.`,
          time: nowTime(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const resetConversation = () => {
    setMessages([]);
    setDraft('');
    setAttachment(null);
    setIsLoading(false);
  };

  const toggleListening = () => {
    const SpeechRecognitionConstructor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    if (!SpeechRecognitionConstructor) {
      setVoiceNotice('المتصفح الحالي لا يدعم الاستماع الصوتي؛ يمكنك الكتابة هنا بدلًا من ذلك.');
      return;
    }
    setVoiceNotice('');
    const recognition = new SpeechRecognitionConstructor();
    recognition.lang = 'ar-SA';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (!transcript.trim()) return;
      setDraft((previous) => `${previous} ${transcript}`.trim());
      window.setTimeout(() => void sendMessage(transcript), 120);
    };
    recognition.onerror = () => {
      setVoiceNotice('تعذر التقاط الصوت. تحقق من إذن الميكروفون ثم حاول مرة أخرى.');
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const speakMessage = (message: Message) => {
    if (!window.speechSynthesis) {
      setVoiceNotice('ميزة النطق غير متاحة في هذا المتصفح.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message.content);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.92;
    utterance.onstart = () => setSpeakingId(message.id);
    utterance.onend = () => setSpeakingId(null);
    window.speechSynthesis.speak(utterance);
  };

  const handleFile = async (file: File) => {
    try {
      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      const readable = ['txt', 'csv', 'md', 'json'].includes(extension);
      let preview = '';
      if (readable) {
        const text = await file.text();
        preview = text.slice(0, 7000);
      }
      const nextAttachment = {
        name: file.name,
        size: file.size,
        kind: extension.toUpperCase() || 'FILE',
        preview,
        mimeType: file.type || 'application/octet-stream',
        data: file.size <= 8 * 1024 * 1024 ? await fileToBase64(file) : undefined,
      };
      setAttachment(nextAttachment);
      setVoiceNotice(file.size <= 8 * 1024 * 1024
        ? 'تم رفع الملف. جارٍ إرساله وتحليله تلقائيًا...'
        : 'تم رفع الملف، لكنه أكبر من 8 ميغابايت؛ سيُرسل اسمه ونوعه للتحليل.');
      window.setTimeout(() => void sendMessage('', nextAttachment), 80);
    } catch {
      setVoiceNotice('تعذر قراءة الملف. جرّب ملفًا نصيًا آخر أو أعد رفعه من جديد.');
    }
  };

  return (
    <section className="mx-auto max-w-[1100px]">
      <div className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#d9cabc] bg-[#faf7f3] px-3 py-1.5 text-[11px] font-semibold text-[#62717a]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#55b7cd]" />
            مساحة خالد الذكية
          </div>
          <h1 data-testid="text-welcome-heading" className="font-serif text-[clamp(1.8rem,4vw,3.25rem)] font-semibold leading-[1.25] tracking-[-0.04em] text-[#17283a]">
            أهلًا بك، ماذا <span className="text-[#d95f50]">نبني</span> اليوم؟
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-7 text-[#68747a]">مكان واحد للفكرة، الملف، والسؤال الصعب. ابدأ برسالة، ودعنا نرتب الفوضى معًا.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={resetConversation} data-testid="button-new-conversation" className="inline-flex items-center gap-2 rounded-xl border border-[#d9cabc] bg-[#faf7f3] px-3.5 py-2.5 text-xs font-semibold text-[#354653] transition hover:-translate-y-0.5 hover:border-[#d95f50] hover:text-[#d95f50]">
            <PenLine size={15} />
            محادثة جديدة
          </button>
          <span className="hidden rounded-xl bg-[#17283a] px-3.5 py-2.5 font-mono text-[10px] text-[#dbe5e7] sm:inline-flex">KAS / 01</span>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_255px]">
        <div className="paper-grid min-h-[630px] overflow-hidden rounded-[25px] border border-[#dfd4c7] bg-[#faf7f3]/70 shadow-[0_18px_50px_rgba(57,45,34,.07)]">
          <div className="flex items-center justify-between border-b border-[#e3d9ce] bg-[#faf7f3]/80 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#17283a] text-[#f7efe5]"><Bot size={18} /></div>
              <div>
                <p className="text-xs font-semibold text-[#25394d]">خالد AI</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#7c898c]"><span className="h-1.5 w-1.5 rounded-full bg-[#55b7cd]" /> متاح الآن</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <span className="hidden rounded-lg bg-[#ece4da] px-2.5 py-1.5 text-[10px] text-[#768087] sm:block">عربي • سياق محفوظ</span>
              <button type="button" data-testid="button-chat-more" aria-label="خيارات المحادثة" className="rounded-lg p-2 text-[#849096] transition hover:bg-[#ece4da] hover:text-[#25394d]"><MoreHorizontal size={17} /></button>
            </div>
          </div>

          <div className="flex min-h-[440px] flex-col gap-5 px-4 py-6 sm:px-8">
            {messages.length === 0 && (
              <div data-testid="empty-chat-state" className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-[22px] bg-[#17283a] text-[#f7efe5]"><Sparkles size={25} /></div>
                <h2 className="font-serif text-xl font-semibold text-[#25394d]">مساحة جديدة تمامًا</h2>
                <p className="mt-2 max-w-xs text-xs leading-6 text-[#7b8587]">اختر اقتراحًا أو اكتب ما يدور في بالك. لا تحتاج إلى صياغة مثالية.</p>
              </div>
            )}
            {messages.map((message) => (
              <div key={message.id} data-testid={`message-${message.role}-${message.id}`} className={`message-in flex gap-3 ${message.role === 'user' ? 'flex-row-reverse self-start' : 'self-stretch'}`}>
                {message.role === 'assistant' ? (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] bg-[#17283a] text-[#f7efe5]"><Bot size={15} /></div>
                ) : (
                  <img src={portraitPath} alt="أنت" className="h-8 w-8 shrink-0 rounded-[11px] object-cover object-top" />
                )}
                <div className={`max-w-[88%] ${message.role === 'user' ? 'items-end' : ''}`}>
                  <div className={`rounded-2xl px-4 py-3 text-[13px] leading-7 ${message.role === 'assistant' ? 'rounded-tr-md border border-[#e1d6ca] bg-[#fffdfb] text-[#34434d]' : 'rounded-tl-md bg-[#df604f] text-white'}`}>
                    <p>{message.content}</p>
                    {message.attachment && (
                      <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/20 bg-black/10 px-2.5 py-2 text-[11px]">
                        <FileText size={14} />
                        <span className="max-w-[180px] truncate">{message.attachment.name}</span>
                        <span className="mr-auto text-white/65">{message.attachment.kind}</span>
                      </div>
                    )}
                  </div>
                  <div className={`mt-1.5 flex items-center gap-2 text-[10px] text-[#92999a] ${message.role === 'user' ? 'justify-end' : ''}`}>
                    <span>{message.time}</span>
                    {message.role === 'assistant' && (
                      <button type="button" onClick={() => speakMessage(message)} data-testid={`button-speak-message-${message.id}`} aria-label="استمع إلى الرد" className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition hover:bg-[#e9e0d6] hover:text-[#d95f50] ${speakingId === message.id ? 'text-[#d95f50]' : ''}`}>
                        <Volume2 size={12} />
                        {speakingId === message.id ? 'يُنطق الآن' : 'استمع'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {isLoading && (
              <div data-testid="status-message-loading" className="message-in flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] bg-[#17283a] text-[#f7efe5]"><Bot size={15} /></div>
                <div className="rounded-2xl rounded-tr-md border border-[#e1d6ca] bg-[#fffdfb] px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#55b7cd]" />
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#55b7cd] [animation-delay:150ms]" />
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#55b7cd] [animation-delay:300ms]" />
                    <span className="mr-1 text-[10px] text-[#849096]">يحضّر الرد</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#e3d9ce] bg-[#faf7f3]/80 p-4 sm:p-5">
            {attachment && (
              <div data-testid="attachment-chip" className="mb-3 flex items-center gap-2 rounded-xl border border-[#b8dbe1] bg-[#edf8fa] px-3 py-2 text-[11px] text-[#275d6b]">
                <FileText size={15} />
                <span className="max-w-[210px] truncate font-semibold">{attachment.name}</span>
                <span className="text-[#5f858d]">{attachment.kind} • {formatBytes(attachment.size)}</span>
                <button type="button" onClick={() => setAttachment(null)} data-testid="button-remove-attachment" aria-label="إزالة المرفق" className="mr-auto rounded-md p-1 transition hover:bg-[#d4edf1]"><X size={14} /></button>
              </div>
            )}
            {voiceNotice && <p data-testid="status-voice-notice" className="mb-2 text-[11px] text-[#b65a4d]">{voiceNotice}</p>}
            <div className="flex items-end gap-2 rounded-2xl border border-[#d8cdc0] bg-[#fffdfb] p-2 shadow-[0_6px_18px_rgba(57,45,34,.05)] transition focus-within:border-[#55b7cd]">
              <button type="button" onClick={() => fileInputRef.current?.click()} data-testid="button-attach-file" aria-label="إرفاق ملف" className="mb-0.5 rounded-xl p-2.5 text-[#6c7c83] transition hover:bg-[#e9f4f5] hover:text-[#327f8e]"><Paperclip size={18} /></button>
              <input ref={fileInputRef} type="file" accept=".txt,.csv,.md,.json,.pdf,.doc,.docx" onChange={(event) => { const file = event.target.files?.[0]; if (file) void handleFile(file); event.target.value = ''; }} data-testid="input-file-upload" className="hidden" />
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(); } }}
                data-testid="input-chat-message"
                rows={1}
                placeholder="اكتب رسالتك هنا..."
                className="max-h-28 min-h-[42px] flex-1 resize-none bg-transparent px-2 py-2 text-[13px] leading-6 text-[#25394d] placeholder:text-[#a2a5a2] focus:outline-none"
              />
              <button type="button" onClick={toggleListening} data-testid="button-toggle-listening" aria-label={isListening ? 'إيقاف الاستماع' : 'بدء الاستماع'} className={`mb-0.5 rounded-xl p-2.5 transition ${isListening ? 'bg-[#df604f] text-white' : 'text-[#6c7c83] hover:bg-[#f7ebe7] hover:text-[#d95f50]'}`}>
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
              <button type="button" onClick={() => sendMessage()} disabled={isLoading || (!draft.trim() && !attachment)} data-testid="button-send-message" aria-label="إرسال الرسالة" className="mb-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-[#17283a] text-white transition hover:-translate-y-0.5 hover:bg-[#263e55] disabled:cursor-not-allowed disabled:opacity-35">
                <ArrowUpLeft size={18} />
              </button>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-3 px-1 text-[10px] text-[#9a9c99]">
              <span>Enter للإرسال • Shift + Enter لسطر جديد</span>
              <span className="hidden items-center gap-1 sm:flex"><Upload size={11} /> TXT / CSV / MD / JSON</span>
            </div>
          </div>
        </div>

        <aside className="space-y-4 xl:pt-12">
          <div className="rounded-[22px] border border-[#dfd4c7] bg-[#17283a] p-5 text-[#f8f1e7] shadow-[0_16px_30px_rgba(23,40,58,.13)]">
            <div className="mb-8 flex items-start justify-between">
              <span className="rounded-lg bg-white/10 px-2 py-1 font-mono text-[9px] tracking-[0.12em] text-[#b7d6db]">STUDIO NOTE</span>
              <Sparkles size={16} className="text-[#f0c867]" />
            </div>
            <p className="font-serif text-[17px] font-semibold leading-8">لا تبحث عن الإجابة الأسرع، ابحث عن السؤال الأوضح.</p>
            <div className="mt-5 flex items-center gap-2 text-[10px] text-[#a4bac0]">
              <span className="h-px w-6 bg-[#df604f]" /> خالد سلمان
            </div>
          </div>
          <div className="rounded-[22px] border border-[#dfd4c7] bg-[#faf7f3] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[#34434d]">جرّب أن تبدأ بـ</h2>
              <CircleHelp size={15} className="text-[#94a0a1]" />
            </div>
            <div className="space-y-2">
              {suggestedPrompts.map((suggestion, index) => (
                <button key={suggestion.label} type="button" onClick={() => sendMessage(suggestion.prompt)} data-testid={`button-suggestion-${index}`} className="group flex w-full items-center gap-2.5 rounded-xl border border-[#e4dacf] bg-[#fffdfb] px-3 py-3 text-right text-[11px] text-[#4e5d64] transition hover:-translate-y-0.5 hover:border-[#8bcbd5] hover:text-[#317989]">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#edf5f5] font-mono text-[10px] text-[#3a8997]">{String(index + 1).padStart(2, '0')}</span>
                  <span className="flex-1">{suggestion.label}</span>
                  <ChevronLeft size={14} className="text-[#9fa8a8] transition group-hover:-translate-x-0.5 group-hover:text-[#55b7cd]" />
                </button>
              ))}
            </div>
          </div>
          <div className="hidden rounded-[22px] border border-[#dfd4c7] bg-[#f0e8df] p-4 sm:block">
            <div className="flex items-center gap-3">
              <Clock3 size={17} className="text-[#d95f50]" />
              <div>
                <p className="text-[11px] font-semibold text-[#34434d]">جلسة مركّزة</p>
                <p className="mt-1 text-[10px] text-[#858b89]">كل شيء يبدأ بخطوة صغيرة</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

function ConceptPage({ type }: { type: 'projects' | 'students' | 'analysis' | 'about' }) {
  const [, setLocation] = useLocation();
  const configs = {
    projects: {
      eyebrow: 'مراجعة المشاريع',
      title: 'فكرتك تستحق عينًا ثانية.',
      description: 'أرسل ملخص مشروعك، وسنراجع الفكرة، تجربة المستخدم، وخطة البناء بوضوح عملي.',
      icon: FolderKanban,
      accent: '#df604f',
      stats: [['مشاريع قيد المراجعة', '03'], ['ملاحظات هذا الأسبوع', '12'], ['خطط جاهزة', '07']],
      cards: ['ملف تعريف منصة تعليمية', 'مساعد يومي للباحثين', 'لوحة مؤشرات لمتجر صغير'],
    },
    students: {
      eyebrow: 'خدمات الطلاب',
      title: 'تعلّم الشيء الذي يخدم هدفك.',
      description: 'جلسات مراجعة، خطط تعلم، وتبسيط للمفاهيم التقنية — باللغة التي تفكر بها.',
      icon: GraduationCap,
      accent: '#328a9a',
      stats: [['مسارات متاحة', '08'], ['جلسات هذا الشهر', '14'], ['ساعات تعلّم', '36']],
      cards: ['أساسيات الذكاء الاصطناعي', 'Python للمشاريع', 'بناء أول نموذج عملي'],
    },
    analysis: {
      eyebrow: 'تحليل البيانات',
      title: 'الأرقام تتكلم. دعنا نصغي.',
      description: 'ارفع ملف CSV أو JSON واحصل على قراءة أولية للأنماط، النواقص، والفرص.',
      icon: BarChart3,
      accent: '#c89038',
      stats: [['ملفات محللة', '24'], ['أنماط مكتشفة', '86'], ['تقارير محفوظة', '11']],
      cards: ['تحليل مبيعات الربع الحالي', 'تنظيف بيانات العملاء', 'تقرير أداء المحتوى'],
    },
    about: {
      eyebrow: 'عن الاستوديو',
      title: 'ذكاء اصطناعي بوجهٍ إنساني.',
      description: 'Khaled AI Studio هو مساحة عمل يقودها الباشمهندس خالد سلمان — مصمم ومطور ذكاء اصطناعي يمني بعمر 22 عامًا.',
      icon: Info,
      accent: '#df604f',
      stats: [['العمر', '22'], ['مجالات العمل', '04'], ['اللغة الأولى', 'العربية']],
      cards: ['تصميم حلول AI', 'تطوير تجارب عربية', 'تعليم وبناء مجتمعات'],
    },
  } as const;
  const config = configs[type];
  const Icon = config.icon;
  return (
    <section className="mx-auto max-w-[1100px]">
      <div className="relative overflow-hidden rounded-[28px] bg-[#17283a] p-6 text-[#f7efe5] sm:p-9 lg:p-12">
        <div className="hero-orbit pointer-events-none absolute -left-20 -top-32 h-80 w-80 rounded-full border border-[#55b7cd]/20" />
        <div className="relative max-w-2xl">
          <div className="mb-5 flex items-center gap-2 text-[11px] font-semibold text-[#9bcbd3]"><Icon size={15} /> {config.eyebrow}</div>
          <h1 data-testid={`text-${type}-heading`} className="font-serif text-[clamp(1.8rem,4vw,3.35rem)] font-semibold leading-[1.3] tracking-[-0.04em]">{config.title}</h1>
          <p className="mt-4 max-w-xl text-sm leading-8 text-[#b8c7ca]">{config.description}</p>
          <Link href="/" data-testid={`link-${type}-start-chat`} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#df604f] px-4 py-3 text-xs font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#ed715d]">
            ابدأ مع خالد AI <ArrowUpLeft size={15} />
          </Link>
        </div>
        <div className="absolute bottom-0 left-10 hidden w-48 opacity-90 lg:block">
          {type === 'about' ? <img src={portraitPath} alt="الباشمهندس خالد سلمان" className="h-52 w-44 rounded-t-[90px] object-cover object-top grayscale-[15%]" /> : <div className="flex h-40 items-end justify-end"><div className="h-32 w-32 rounded-full border-[18px] border-[#55b7cd]/30 border-r-[#df604f] border-t-[#f0c867]" /></div>}
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {config.stats.map(([label, value], index) => (
          <div key={label} data-testid={`stat-${type}-${index}`} className="rounded-2xl border border-[#dfd4c7] bg-[#faf7f3] p-5">
            <p className="font-mono text-2xl font-bold text-[#17283a]">{value}</p>
            <p className="mt-2 text-[11px] text-[#7d8787]">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {config.cards.map((card, index) => (
          <button type="button" key={card} onClick={() => setLocation('/')} data-testid={`button-${type}-card-${index}`} className="group rounded-2xl border border-[#dfd4c7] bg-[#faf7f3] p-5 text-right transition hover:-translate-y-1 hover:border-[#9bcbd3] hover:shadow-[0_14px_28px_rgba(57,45,34,.08)]">
            <span className="mb-8 flex h-9 w-9 items-center justify-center rounded-xl text-white" style={{ backgroundColor: config.accent }}><Icon size={17} /></span>
            <p className="text-sm font-semibold text-[#34434d]">{card}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-[11px] text-[#8b9492] transition group-hover:text-[#328a9a]">فتح المساحة <ChevronLeft size={13} /></span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Router() {
  return (
    <ErrorBoundary>
      <WorkspaceShell>
        <Switch>
          <Route path="/" component={ChatWorkspace} />
          <Route path="/projects"><ConceptPage type="projects" /></Route>
          <Route path="/students"><ConceptPage type="students" /></Route>
          <Route path="/analysis"><ConceptPage type="analysis" /></Route>
          <Route path="/about"><ConceptPage type="about" /></Route>
          <Route component={NotFound} />
        </Switch>
      </WorkspaceShell>
    </ErrorBoundary>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;