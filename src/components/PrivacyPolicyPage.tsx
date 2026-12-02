import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  EyeOff,
  FileSpreadsheet,
  FileText,
  HardDrive,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Copy,
  Check,
  Mail,
  Trash2,
  BellRing,
  BookOpen
} from 'lucide-react';
import { motion } from 'motion/react';

interface PrivacyPolicyPageProps {
  onBackToHome: () => void;
  onGoToLogin?: () => void;
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({
  onBackToHome,
  onGoToLogin
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [activeLang, setActiveLang] = useState<'ar' | 'en'>('ar');
  const currentFullUrl = typeof window !== 'undefined' ? `${window.location.origin}/privacy` : 'https://omran-quran.app/privacy';

  const handleCopyUrl = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(currentFullUrl);
    }
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 3000);
  };

  return (
    <div
      className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans selection:bg-[#EA580C] selection:text-white py-6 sm:py-10 px-4 sm:px-6 lg:px-8"
      dir={activeLang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="max-w-4xl mx-auto space-y-6 relative z-10">
        {/* Top Navigation Bar - Crisp Single Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border-2 border-[#E2E8F0] border-b-4 border-b-[#CBD5E1] p-4 rounded-2xl shadow-sm">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-black text-[#EA580C] hover:text-[#C2410C] transition-colors cursor-pointer"
          >
            <ArrowRight className={`w-4 h-4 ${activeLang === 'en' ? 'rotate-180' : ''}`} />
            <span>{activeLang === 'ar' ? 'الرجوع إلى الصفحة الرئيسية لمنظومة عُمْرَان' : 'Back to Omran Quran Platform Homepage'}</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-[#F8FAFC] p-1 rounded-xl border-2 border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setActiveLang('ar')}
                className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  activeLang === 'ar' ? 'bg-[#EA580C] text-white shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                العربية
              </button>
              <button
                type="button"
                onClick={() => setActiveLang('en')}
                className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  activeLang === 'en' ? 'bg-[#EA580C] text-white shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                English (Google Review)
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border-2 border-[#E2E8F0] border-b-4 border-b-[#CBD5E1] text-[#0F172A] hover:border-[#EA580C] text-xs font-bold transition-all cursor-pointer active:translate-y-[1px]"
              title="نسخ رابط صفحة الخصوصية"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5 text-[#EA580C]" />}
              <span>{copiedUrl ? (activeLang === 'ar' ? 'تم نسخ الرابط!' : 'URL Copied!') : (activeLang === 'ar' ? 'نسخ رابط الخصوصية' : 'Copy Policy URL')}</span>
            </button>

            {onGoToLogin && (
              <button
                type="button"
                onClick={onGoToLogin}
                className="px-4 py-1.5 rounded-xl bg-[#EA580C] hover:bg-[#F97316] text-white border-2 border-[#EA580C] border-b-4 border-b-[#C2410C] text-xs font-black transition-all cursor-pointer active:translate-y-[1px]"
              >
                {activeLang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            )}
          </div>
        </div>

        {/* Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border-2 border-[#E2E8F0] border-b-4 border-b-[#CBD5E1] rounded-3xl p-6 sm:p-8 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#EA580C] border-b-4 border-[#C2410C] text-white flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <span className="text-[11px] px-3 py-0.5 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] font-black inline-block mb-1">
                {activeLang === 'ar' ? 'وثيقة سياسة الخصوصية وحماية البيانات الرسمية' : 'Official App Privacy Policy & Data Protection Statement'}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black font-heading text-[#0F172A]">
                {activeLang === 'ar' ? 'سياسة الخصوصية - منظومة عُمْرَان لإدارة الحلقات والمجمعات القرآنية' : 'Privacy Policy - Omran Quran Platform'}
              </h1>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed max-w-3xl font-medium">
            {activeLang === 'ar' ? (
              <>
                تلتزم <strong>منظومة عُمْرَان لإدارة الحلقات والمجمعات القرآنية (Omran Quran Platform)</strong> بحماية خصوصية وأمان بيانات المعلمين والطلاب وأولياء الأمور والمشرفين. توضح هذه الوثيقة بوضوح وشفافية تفاصيل جمع واستخدام وتخزين البيانات، وحمايتها، والامتثال لسياسة بيانات مستخدمي خدمات Google API بما في ذلك متطلبات الاستخدام المحدود (Limited Use).
              </>
            ) : (
              <>
                <strong>Omran Quran Platform (منظومة عُمْرَان لإدارة الحلقات والمجمعات القرآنية)</strong> is committed to protecting the privacy and security of teachers, students, parents, and supervisors. This policy comprehensively discloses what user data is accessed, how it is used, stored, and protected, our strict zero-third-party sharing policy, and our adherence to the Google API Services User Data Policy, including Limited Use requirements.
              </>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-3 text-[11px] text-[#475569] border-t border-[#E2E8F0]">
            <span><strong>{activeLang === 'ar' ? 'تاريخ السريان وآخر تحديث:' : 'Effective & Last Updated:'}</strong> September 20, 2026</span>
            <span>•</span>
            <span><strong>{activeLang === 'ar' ? 'الرابط المعتمد:' : 'Official URL:'}</strong> <code className="font-mono text-[#C2410C] font-bold">{currentFullUrl}</code></span>
            <span>•</span>
            <span><strong>{activeLang === 'ar' ? 'الدعم الفني وتواصل المطور:' : 'Developer & Support Email:'}</strong> <a href="mailto:fds421885@gmail.com" className="font-mono text-[#EA580C] font-bold underline">fds421885@gmail.com</a></span>
          </div>
        </motion.div>

        {/* Section 1: Strict Zero Sharing / No Third Parties */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 }}
          className="bg-white border-2 border-[#E2E8F0] border-b-4 border-b-[#CBD5E1] rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#16A34A] flex items-center justify-center border border-[#BBF7D0]">
              <EyeOff className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#0F172A] font-heading">
              {activeLang === 'ar' ? '1. عدم مشاركة أو بيع البيانات إطلاقاً (Strict Zero Third-Party Sharing)' : '1. Strict Zero Third-Party Sharing and Non-Sale of Data'}
            </h2>
          </div>

          <div className="space-y-3 text-xs sm:text-sm text-[#334155] leading-relaxed">
            <div className="p-4 rounded-2xl bg-[#FFF7ED] border-2 border-[#FED7AA] font-bold text-[#9A3412]">
              {activeLang === 'ar' ? (
                <>
                  <span className="text-[#EA580C] font-black">【إقرار صريح لا لبس فيه】</span> لا تقوم منظومة عُمْرَان ببيع، أو تأجير، أو مشاركة، أو نقل، أو الإفصاح عن أي بيانات مستخدمين شخصية أو بيانات تم استلامها من خدمات Google API إلى أي طرف ثالث، أو وسطاء بيانات، أو شركات إعلانية، أو جهات تجارية تحت أي ظرف كان.
                </>
              ) : (
                <>
                  <span className="text-[#EA580C] font-black">[Explicit Affirmation]</span> Omran Quran Platform does NOT sell, rent, lease, share, transfer, or disclose any personal user data or information received from Google APIs to any third parties, data brokers, advertising platforms, or commercial partners under any circumstances.
                </>
              )}
            </div>

            <ul className="space-y-2 list-disc list-inside text-[#475569] pr-2 font-medium">
              {activeLang === 'ar' ? (
                <>
                  <li>البيانات المُسجلة في المنظومة تُستخدم حصرياً لإدارة العمليات التعليمية للحلقات القرآنية (متابعة الحفظ، الحضور، درجات الاختبارات).</li>
                  <li>لا يتم استخدام بيانات المستخدمين أو الطلاب لتدريب أي نماذج للذكاء الاصطناعي (AI/ML models).</li>
                  <li>المنظومة خالية تماماً من أدوات التتبع الإعلاني وملفات تعريف الارتباط الدعائية.</li>
                </>
              ) : (
                <>
                  <li>All information stored is used strictly and exclusively for managing the educational operations of Quran memorization circles (memorization logs, attendance, and exam grades).</li>
                  <li>User data and Google API data are NEVER used to train any Artificial Intelligence (AI) or Machine Learning (ML) models.</li>
                  <li>The platform contains zero third-party advertising trackers, marketing cookies, or tracking pixels.</li>
                </>
              )}
            </ul>
          </div>
        </motion.div>

        {/* Section 2: Scopes & Google User Data Handled */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="bg-white border-2 border-[#FED7AA] border-b-4 border-b-[#EA580C] rounded-3xl p-6 sm:p-8 space-y-5 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EA580C] text-white flex items-center justify-center font-black">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] px-2.5 py-0.5 rounded-lg bg-[#FFF7ED] text-[#C2410C] font-black border border-[#FED7AA]">
                Google Workspace Scopes & Data Usage
              </span>
              <h2 className="text-lg sm:text-xl font-black text-[#0F172A] font-heading mt-0.5">
                {activeLang === 'ar' ? '2. أذونات وبيانات Google المطلوبة وكيفية استخدامها بدقة' : '2. Google API Scopes Requested and Exact Functional Purposes'}
              </h2>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed font-medium">
            {activeLang === 'ar'
              ? 'تطلب المنظومة أذونات Google OAuth بموافقة صريحة واختيارية من المشرف أو المعلم فقط عند طلب وظائف محددة، وهي:'
              : 'Omran Quran Platform requests Google OAuth permissions strictly upon the explicit, optional consent of the supervisor/teacher for specific educational features:'}
          </p>

          <div className="space-y-4 text-xs sm:text-sm">
            {/* Scope 1: Google Sheets */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 font-black text-[#0F172A]">
                  <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" />
                  <span>{activeLang === 'ar' ? 'نطاق جداول بيانات Google (Google Sheets)' : 'Google Sheets API Scope'}</span>
                </div>
                <code className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]">
                  https://www.googleapis.com/auth/spreadsheets
                </code>
              </div>
              <p className="text-[#475569] text-xs leading-relaxed">
                {activeLang === 'ar' ? (
                  <>
                    <strong>البيانات التي يتم الوصول إليها والغرض:</strong> نقوم بإنشاء وتحديث جداول البيانات التي ينشئها المستخدم خصيصاً عبر المنظومة لتصدير سجلات حضور الطلاب، درجات التسميع اليومية، والتقارير الدورية إلى حسابه الشخصي في Google Sheets.
                  </>
                ) : (
                  <>
                    <strong>Data Accessed & Purpose:</strong> Allows the application to create and update spreadsheets specifically created by the user within the platform. Used to export student attendance, daily memorization marks, and periodic reports directly to the user's personal Google Sheets.
                  </>
                )}
              </p>
            </div>

            {/* Scope 2: Google Forms */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 font-black text-[#0F172A]">
                  <FileText className="w-4 h-4 text-[#0284C7]" />
                  <span>{activeLang === 'ar' ? 'نطاق نماذج Google (Google Forms)' : 'Google Forms API Scope'}</span>
                </div>
                <code className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#EFF6FF] text-[#0369A1] border border-[#BAE6FD]">
                  https://www.googleapis.com/auth/forms.body
                </code>
              </div>
              <p className="text-[#475569] text-xs leading-relaxed">
                {activeLang === 'ar' ? (
                  <>
                    <strong>البيانات التي يتم الوصول إليها والغرض:</strong> توليد نماذج اختبارات قرآنية اختيارية من بنك الأسئلة بالمنصة، وتصدير الأسئلة إلى نموذج في حساب المعلم لاستقبال إجابات الطلاب واسترجاع درجات التقييم التلقائية.
                  </>
                ) : (
                  <>
                    <strong>Data Accessed & Purpose:</strong> Allows creating Quranic assessment forms based on questions authored by the teacher, and reading the resulting assessment score to automatically populate the student leaderboard.
                  </>
                )}
              </p>
            </div>

            {/* Scope 3: Google Drive file scope */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 font-black text-[#0F172A]">
                  <HardDrive className="w-4 h-4 text-[#EA580C]" />
                  <span>{activeLang === 'ar' ? 'نطاق ملفات Google Drive المحددة (drive.file)' : 'Google Drive App-Specific Files Scope'}</span>
                </div>
                <code className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                  https://www.googleapis.com/auth/drive.file
                </code>
              </div>
              <p className="text-[#475569] text-xs leading-relaxed">
                {activeLang === 'ar' ? (
                  <>
                    <strong>البيانات التي يتم الوصول إليها والغرض:</strong> حفظ واسترجاع ملف النسخة الاحتياطية المشفرة (JSON) الخاص بالمجمع القرآني فقط داخل مجلد خاص يحمل اسم المنصة في مساحة Google Drive للمستخدم. لا يمكن للتطبيق رؤية أو قراءة أي ملفات أخرى في Drive.
                  </>
                ) : (
                  <>
                    <strong>Data Accessed & Purpose:</strong> Used exclusively to create and retrieve the encrypted JSON backup archive file in a dedicated Omran app folder on the user's Google Drive. The application cannot access, view, or read any other files stored on the user's Google Drive.
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Mandatory Google Limited Use Statement */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF7ED] border-2 border-[#FDBA74] text-xs leading-relaxed space-y-3">
            <div className="font-black flex items-center gap-2 text-[#C2410C] text-sm">
              <ShieldCheck className="w-5 h-5 text-[#EA580C] shrink-0" />
              <span>Google API Services User Data Policy - Limited Use Disclosure</span>
            </div>

            <div className="p-3 bg-white rounded-xl border border-[#FED7AA] text-[#0F172A] font-medium space-y-2">
              <p><strong>Verbatim Compliance Statement:</strong></p>
              <blockquote className="italic border-l-2 border-[#EA580C] pl-3 text-[#334155]">
                "Omran Quran Platform's use and transfer to any other app of information received from Google APIs will adhere to the{' '}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold text-[#EA580C] hover:text-[#C2410C] inline-flex items-center gap-1"
                >
                  Google API Services User Data Policy
                  <ExternalLink className="w-3 h-3" />
                </a>
                , including the Limited Use requirements."
              </blockquote>
            </div>

            <p className="text-[#475569] text-[11px] font-medium">
              إن استخدام منظومة عُمْرَان ونقلها لأي معلومات يتم تلقيها من واجهات برمجة تطبيقات Google إلى أي تطبيق آخر سيلتزم تماماً بسياسة بيانات مستخدم خدمات Google API، بما في ذلك متطلبات الاستخدام المحدود (Limited Use).
            </p>
          </div>
        </motion.div>

        {/* Section 3: Data Protection */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="bg-white border-2 border-[#E2E8F0] border-b-4 border-b-[#CBD5E1] rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#EA580C] flex items-center justify-center border border-[#FED7AA]">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#0F172A] font-heading">
              {activeLang === 'ar' ? '3. آليات حماية وتشفير البيانات الحساسة (Data Security & Encryption)' : '3. Data Security, Protection Mechanisms & Encryption'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <strong className="text-[#C2410C] block font-black text-xs">
                {activeLang === 'ar' ? 'التشفير أثناء النقل (In Transit)' : 'In-Transit Encryption'}
              </strong>
              <span className="text-[#475569] text-xs">
                {activeLang === 'ar' ? 'كافة الاتصالات مشفرة عبر بروتوكول TLS 1.3 / HTTPS الآمن لحماية البيانات.' : 'All network communications are secured using modern TLS 1.3 / HTTPS encryption.'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <strong className="text-[#C2410C] block font-black text-xs">
                {activeLang === 'ar' ? 'التشفير أثناء التخزين (At Rest)' : 'At-Rest Encryption'}
              </strong>
              <span className="text-[#475569] text-xs">
                {activeLang === 'ar' ? 'تُخزن السجلات في خوادم Google Cloud السحابية المحمية بتشفير AES-256.' : 'Database records are hosted on secure Google Cloud servers with AES-256 encryption at rest.'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <strong className="text-[#C2410C] block font-black text-xs">
                {activeLang === 'ar' ? 'أمان رموز OAuth' : 'OAuth Token Isolation'}
              </strong>
              <span className="text-[#475569] text-xs">
                {activeLang === 'ar' ? 'رموز تفويض Google OAuth تُحفظ فقط في جلسة المتصفح المعزولة لدى المستخدم.' : 'OAuth tokens are held in client-side secure sandbox storage and never exposed in logs.'}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <strong className="text-[#C2410C] block font-black text-xs">
                {activeLang === 'ar' ? 'عزل البيانات الصارم' : 'Multi-Tenant Isolation'}
              </strong>
              <span className="text-[#475569] text-xs">
                {activeLang === 'ar' ? 'فصل تام بين سجلات المجمعات القرآنية المختلفة لضمان السرية التامة.' : 'Strict tenant separation ensures each Quranic complex operates with complete data isolation.'}
              </span>
            </div>
          </div>
        </motion.div>

        {/* Section 4: Data Retention & Deletion */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16 }}
          className="bg-white border-2 border-[#E2E8F0] border-b-4 border-b-[#CBD5E1] rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#EA580C] flex items-center justify-center border border-[#FED7AA]">
              <Trash2 className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#0F172A] font-heading">
              {activeLang === 'ar' ? '4. فترات الاحتفاظ بالبيانات، وسياسة الحذف، وإلغاء الأذونات' : '4. Data Retention, User Deletion Rights & Permission Revocation'}
            </h2>
          </div>

          <div className="space-y-3 text-xs leading-relaxed text-[#475569]">
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <h3 className="font-black text-[#0F172A] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                <span>{activeLang === 'ar' ? 'فترة الاحتفاظ بالبيانات (Data Retention Period):' : 'Data Retention Period:'}</span>
              </h3>
              <p>
                {activeLang === 'ar'
                  ? 'يتم الاحتفاظ ببيانات الطلاب والحلقات طالما كان حساب المجمع أو المعلم نشطاً خلال العام الدراسي القرآني. في حال طلب حذف البيانات، يتم مسح السجلات نهائياً خلال 30 يوماً.'
                  : 'Student records and attendance are retained only while the Quranic complex or teacher account remains active. Upon deletion request, all associated data is permanently erased within 30 days.'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <h3 className="font-black text-[#0F172A] flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-[#EA580C]" />
                <span>{activeLang === 'ar' ? 'حق حذف البيانات فورياً:' : 'How to Request Immediate Data Deletion:'}</span>
              </h3>
              <p>
                {activeLang === 'ar' ? (
                  <>
                    يحق لأي مستخدم طلب الحذف الكامل والدائم لكافة بياناته عبر مراسلة بريد الدعم الفني:{' '}
                    <a href="mailto:fds421885@gmail.com" className="font-mono text-[#EA580C] font-bold underline">fds421885@gmail.com</a>
                    ، ويتم التأكيد خلال 48 ساعة.
                  </>
                ) : (
                  <>
                    Any user may request immediate data deletion by emailing{' '}
                    <a href="mailto:fds421885@gmail.com" className="font-mono text-[#EA580C] font-bold underline">fds421885@gmail.com</a>. Processed within 48 hours.
                  </>
                )}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
              <h3 className="font-black text-[#0F172A] flex items-center gap-2">
                <ExternalLink className="w-4 h-4 text-[#0284C7]" />
                <span>{activeLang === 'ar' ? 'إلغاء أذونات Google في أي وقت:' : 'How to Revoke Google Permissions Anytime:'}</span>
              </h3>
              <p>
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#EA580C] font-bold underline inline-flex items-center gap-1"
                >
                  {activeLang === 'ar' ? 'إدارة تطبيقات الجهات الخارجية بحساب Google' : 'Google Third-Party Account Permissions'}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </p>
            </div>
          </div>
        </motion.div>

        {/* Section 5: Notification of Changes */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white border-2 border-[#E2E8F0] border-b-4 border-b-[#CBD5E1] rounded-3xl p-6 sm:p-8 space-y-3 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#EA580C] flex items-center justify-center border border-[#FED7AA]">
              <BellRing className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#0F172A] font-heading">
              {activeLang === 'ar' ? '5. إشعار التغييرات وتحديثات سياسة الخصوصية' : '5. Policy Updates and Notification of Changes'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            {activeLang === 'ar'
              ? 'تلتزم إدارة منظومة عُمْرَان بإشعار المستخدمين مقدماً عند حدوث أي تغييرات جوهرية على سياسة الخصوصية، عبر نشر التعديلات هنا وعرض تنبيه واضح داخل المنصة.'
              : 'Omran Quran Platform undertakes to notify users in advance of any material policy revisions via an updated Effective Date and prominent in-app notices.'}
          </p>
        </motion.div>

        {/* Section 6: Support Contact */}
        <div className="bg-white border-2 border-[#FED7AA] border-b-4 border-b-[#EA580C] rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="space-y-1.5 text-center sm:text-right">
            <div className="flex items-center justify-center sm:justify-start gap-2 text-[#EA580C]">
              <Mail className="w-5 h-5" />
              <h3 className="text-base sm:text-lg font-black font-heading text-[#0F172A]">
                {activeLang === 'ar' ? 'التواصل والدعم الفني ومسؤول حماية البيانات' : 'Developer, Privacy Officer & Support Contact'}
              </h3>
            </div>
            <div className="text-xs font-mono text-[#C2410C] font-bold">
              <a href="mailto:fds421885@gmail.com" className="underline hover:text-[#EA580C]">fds421885@gmail.com</a>
            </div>
            <div className="text-[11px] text-[#475569] font-semibold flex items-center justify-center sm:justify-start gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" />
              <span>{activeLang === 'ar' ? 'المطور والمشرف البرمجي: م. محمد منتصر' : 'Lead Developer & Architect: Eng. Mohamed Montaser'}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToHome}
            className="px-6 py-3 rounded-2xl bg-[#EA580C] hover:bg-[#F97316] border-2 border-[#EA580C] border-b-4 border-b-[#C2410C] text-white font-black text-xs sm:text-sm shadow-sm transition-all cursor-pointer shrink-0 active:translate-y-[1px]"
          >
            {activeLang === 'ar' ? 'الرجوع للصفحة الرئيسية' : 'Return to Home'}
          </button>
        </div>
      </div>
    </div>
  );
};
