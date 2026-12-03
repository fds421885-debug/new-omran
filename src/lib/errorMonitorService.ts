import { PlatformErrorLog } from '../types';
import { OmranDataService } from './firebase';

const RECENT_ERROR_WINDOW_MS = 12000;
const LONG_TASK_THRESHOLD_MS = 350;
const SLOW_API_THRESHOLD_MS = 5000;

class ErrorMonitorServiceClass {
  private initialized = false;
  private recentFingerprints = new Map<string, number>();
  private lagSamples = 0;

  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    // 1. Global uncaught runtime errors
    window.addEventListener('error', (event) => {
      try {
        const msg = event.message || 'خطأ برمجي غير متوقع';
        // Ignore harmless ResizeObserver noise
        if (/ResizeObserver loop/i.test(msg)) return;
        this.reportError({
          category: 'runtime',
          severity: 'critical',
          title: 'خطأ وقت التشغيل (Runtime Error)',
          message: msg,
          source: event.filename ? `${event.filename}:${event.lineno || 0}` : 'window.error',
          stack: event.error?.stack ? String(event.error.stack).slice(0, 1200) : undefined
        });
      } catch {}
    });

    // 2. Unhandled Promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      try {
        const reason = event.reason;
        const msg = reason?.message || String(reason || 'Promise rejection');
        // Ignore benign HMR / WebSocket abort noise
        if (/WebSocket|AbortError|The user aborted a request/i.test(msg)) return;
        const isFirestore = /firestore|permission-denied|firebase/i.test(msg);
        const isAI = /gemini|429|RESOURCE_EXHAUSTED|quota|apiKey/i.test(msg);
        this.reportError({
          category: isFirestore ? 'firestore' : isAI ? 'ai' : 'runtime',
          severity: isAI || isFirestore ? 'critical' : 'warning',
          title: isFirestore
            ? 'خطأ في قاعدة البيانات (Firestore)'
            : isAI
            ? 'عطل في الذكاء الاصطناعي'
            : 'وعد غير معالج (Unhandled Rejection)',
          message: msg.slice(0, 400),
          source: 'unhandledrejection',
          stack: reason?.stack ? String(reason.stack).slice(0, 1200) : undefined
        });
      } catch {}
    });

    // 3. PerformanceObserver for UI main-thread lag (>350ms long tasks)
    try {
      if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.duration >= LONG_TASK_THRESHOLD_MS) {
              this.lagSamples++;
              if (this.lagSamples % 2 === 1) {
                this.reportError({
                  category: 'ui_lag',
                  severity: entry.duration >= 1000 ? 'critical' : 'warning',
                  title: `تباطؤ في استجابة الواجهة (${Math.round(entry.duration)}ms)`,
                  message: `رُصد تجمد أو ثقل في الخيط الرئيسي للمتصفح لمدة ${Math.round(entry.duration)} مللي ثانية.`,
                  source: window.location.pathname || 'ui_main_thread',
                  details: `Duration: ${Math.round(entry.duration)}ms | Name: ${entry.name || 'self'}`
                });
              }
            }
          }
        });
        observer.observe({ entryTypes: ['longtask'] });
      }
    } catch {}

    // 4. Fetch timing wrapper for slow /api/* calls (>5s) or 5xx server failures
    try {
      const origFetch = window.fetch.bind(window);
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input?.url || '';
        const isApiCall = urlStr.includes('/api/');
        const started = performance.now();
        try {
          const response = await origFetch(input, init);
          const elapsed = performance.now() - started;

          if (isApiCall && !urlStr.includes('/api/errors')) {
            if (response.status >= 500) {
              this.reportError({
                category: urlStr.includes('/api/gemini') || urlStr.includes('/api/placement') ? 'ai' : 'api',
                severity: 'critical',
                title: `فشل طلب الخادم (${response.status})`,
                message: `المسار ${urlStr} أعاد حالة خطأ ${response.status}`,
                source: urlStr,
                details: `Latency: ${Math.round(elapsed)}ms`
              });
            } else if (elapsed > SLOW_API_THRESHOLD_MS && !urlStr.includes('evaluate-recitation') && !urlStr.includes('submit-and-analyze')) {
              this.reportError({
                category: 'ui_lag',
                severity: 'warning',
                title: `بطء شديد في استجابة الخادم (${(elapsed / 1000).toFixed(1)}ث)`,
                message: `استغرق الطلب إلى ${urlStr} وقتاً طويلاً (${Math.round(elapsed)}ms).`,
                source: urlStr
              });
            }
          }
          return response;
        } catch (err: any) {
          if (isApiCall && !urlStr.includes('/api/errors')) {
            const msg = err?.message || String(err);
            if (!/AbortError/i.test(msg)) {
              this.reportError({
                category: 'api',
                severity: 'critical',
                title: 'فشل الاتصال بالخادم',
                message: `${urlStr}: ${msg}`,
                source: urlStr
              });
            }
          }
          throw err;
        }
      };
    } catch {}
  }

  async reportError(input: {
    category: PlatformErrorLog['category'];
    severity: PlatformErrorLog['severity'];
    title: string;
    message: string;
    details?: string;
    source?: string;
    complexId?: string;
    stack?: string;
  }): Promise<void> {
    try {
      const fingerprint = `${input.category}::${input.title}::${input.message.slice(0, 120)}`;
      const now = Date.now();
      const lastAt = this.recentFingerprints.get(fingerprint);
      if (lastAt && now - lastAt < RECENT_ERROR_WINDOW_MS) {
        return;
      }
      this.recentFingerprints.set(fingerprint, now);

      const entry: PlatformErrorLog = {
        id: `err_${now}_${Math.random().toString(36).substring(2, 7)}`,
        category: input.category,
        severity: input.severity,
        title: input.title,
        message: input.message,
        details: input.details,
        source: input.source,
        complexId: input.complexId,
        stack: input.stack,
        createdAt: new Date(now).toISOString(),
        resolved: false
      };

      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('omran:platform-error', { detail: entry }));
        } catch {}
      }

      await OmranDataService.logPlatformError(entry).catch(() => {});
    } catch {}
  }
}

export const errorMonitorService = new ErrorMonitorServiceClass();
