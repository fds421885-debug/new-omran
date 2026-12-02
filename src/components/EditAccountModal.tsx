import React, { useState } from 'react';
import {
  User,
  Lock,
  Phone,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  Save,
  KeyRound,
  Copy,
  Check,
  UserCog
} from 'lucide-react';
import {
  TeacherAccount,
  Student,
  QuranComplex,
  AppSettings,
  getFourPartNameValidation,
  isTeacherSupervisor,
  getTeacherSixDigitCode
} from '../types';
import { RANK_HIERARCHY, resolveTeacherRank } from '../lib/rankUtils';
import { resolveLightTheme } from '../lib/themeUtils';

interface EditAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTeacher: TeacherAccount;
  allTeachers: TeacherAccount[];
  allStudents: Student[];
  activeComplex?: QuranComplex | null;
  settings?: AppSettings;
  onSaveTeacherAccount: (updatedTeacher: TeacherAccount) => Promise<void>;
}

export const EditAccountModal: React.FC<EditAccountModalProps> = ({
  isOpen,
  onClose,
  currentTeacher,
  allTeachers,
  allStudents,
  activeComplex,
  settings,
  onSaveTeacherAccount
}) => {
  const lightTheme = resolveLightTheme(activeComplex?.theme || settings?.theme);
  const [name, setName] = useState(currentTeacher.name || '');
  const [username, setUsername] = useState(currentTeacher.username || '');
  const [password, setPassword] = useState(currentTeacher.password || '');
  const [confirmPassword, setConfirmPassword] = useState(currentTeacher.password || '');
  const [phone, setPhone] = useState(currentTeacher.phone || '');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  if (!isOpen) return null;

  const teacherCode = currentTeacher.teacherCode || getTeacherSixDigitCode(currentTeacher);

  const handleCopyCode = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(teacherCode);
      }
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    }
  };

  const normalizeText = (text: string) => {
    return text
      .trim()
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[\u064B-\u065F]/g, '')
      .replace(/\s+/g, ' ');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanName = name.trim();
    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (!cleanName || !cleanUser || !cleanPass) {
      setErrorMsg('يرجى ملء جميع الحقول المطلوبة (الاسم، اسم المستخدم، وكلمة المرور).');
      return;
    }

    const targetRoleLabel: 'معلم' | 'مشرف' = isTeacherSupervisor(currentTeacher) ? 'مشرف' : 'معلم';

    const nameVal = getFourPartNameValidation(cleanName, targetRoleLabel);
    if (!nameVal.isValid) {
      setErrorMsg(nameVal.message || 'يلزم كتابة الاسم الرباعي كاملاً (الاسم، اسم الأب، اسم الجد، واسم العائلة).');
      return;
    }

    if (cleanPass !== confirmPassword.trim()) {
      setErrorMsg('كلمة المرور وتأكيد كلمة المرور غير متطابقين.');
      return;
    }

    const normName = normalizeText(cleanName);
    const normUser = cleanUser.toLowerCase();

    const duplicateUser = allTeachers.find(
      t => t.id !== currentTeacher.id && (t.username || '').trim().toLowerCase() === normUser
    );
    if (duplicateUser) {
      setErrorMsg(`اسم المستخدم (${cleanUser}) مستخدم بالفعل من قبل حساب آخر.`);
      return;
    }

    const duplicateTeacherName = allTeachers.find(
      t => t.id !== currentTeacher.id && normalizeText(t.name) === normName
    );
    if (duplicateTeacherName) {
      setErrorMsg(`عذراً، هذا الاسم (${cleanName}) مسجل مسبقاً لمعلم أو مشرف آخر في المنظومة!`);
      return;
    }

    const duplicateStudentName = allStudents.find(
      s => normalizeText(s.name) === normName
    );
    if (duplicateStudentName) {
      setErrorMsg(`عذراً، هذا الاسم (${cleanName}) مطابق لاسم طالب مسجل في الحلقات!`);
      return;
    }

    setIsSaving(true);
    try {
      const updated: TeacherAccount = {
        ...currentTeacher,
        name: cleanName,
        username: cleanUser,
        password: cleanPass,
        phone: phone.trim()
      };

      await onSaveTeacherAccount(updated);
      setSuccessMsg('تم حفظ وتحديث بيانات حسابك بنجاح!');
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحديث بيانات الحساب. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSaving(false);
    }
  };

  const targetRoleLabel: 'معلم' | 'مشرف' = isTeacherSupervisor(currentTeacher) ? 'مشرف' : 'معلم';
  const nameVal = getFourPartNameValidation(name, targetRoleLabel);
  const rankId = resolveTeacherRank(currentTeacher);
  const rankMeta = RANK_HIERARCHY[rankId];

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto overscroll-contain">
      <div
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto overscroll-contain border-2 border-b-4 rounded-3xl p-5 sm:p-8 shadow-xl text-right relative my-auto"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow,
          color: lightTheme.text
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق النافذة"
          className="absolute top-4 left-4 sm:top-5 sm:left-5 w-10 h-10 flex items-center justify-center rounded-xl transition-colors cursor-pointer hover:opacity-80"
          style={{ color: lightTheme.subtext, backgroundColor: lightTheme.inputBg }}
          title="إغلاق النافذة"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3.5 mb-5 pb-4 border-b pl-10" style={{ borderColor: lightTheme.border }}>
          <div
            className="w-12 h-12 rounded-2xl border-2 border-b-4 flex items-center justify-center shrink-0"
            style={{
              backgroundColor: lightTheme.accent,
              borderColor: lightTheme.accent,
              borderBottomColor: lightTheme.accentShadow,
              color: lightTheme.accentText
            }}
          >
            <UserCog className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-black font-heading" style={{ color: lightTheme.text }}>
                تعديل بيانات الحساب
              </h3>
              <span
                className="text-[10px] px-2.5 py-0.5 rounded-lg font-black"
                style={{
                  backgroundColor: rankMeta.softBgHex,
                  color: rankMeta.textOnSoftHex,
                  border: `1px solid ${rankMeta.softBorderHex}`
                }}
              >
                {rankMeta.badgeText}
              </span>
            </div>
            <p className="text-xs mt-0.5 font-semibold" style={{ color: lightTheme.subtext }}>
              {rankMeta.label} • {rankMeta.scopeSummary}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-start gap-2.5 leading-relaxed font-bold">
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] text-[#15803D] text-xs flex items-center gap-2 font-bold">
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Unique 6-Digit Teacher Code Card */}
        <div
          className="mb-5 p-4 rounded-2xl border-2 border-b-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
          style={{
            backgroundColor: lightTheme.accentSoft,
            borderColor: lightTheme.accentSoftBorder,
            borderBottomColor: lightTheme.accent
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: lightTheme.card,
                borderColor: lightTheme.accentSoftBorder,
                color: lightTheme.accent
              }}
            >
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black" style={{ color: lightTheme.text }}>الرمز الفريد للمعلم (6 أرقام):</span>
                <span
                  className="text-[10px] px-2 py-0.5 rounded-lg font-black border"
                  style={{
                    backgroundColor: lightTheme.card,
                    color: lightTheme.accentInk,
                    borderColor: lightTheme.accentSoftBorder
                  }}
                >
                  للإلحاق بالحلقات
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono tracking-widest mt-0.5 tabular-nums" dir="ltr" style={{ color: lightTheme.accentInk }}>
                {teacherCode}
              </div>
              <p className="text-[10px] mt-0.5 font-medium" style={{ color: lightTheme.subtext }}>
                شارك هذا الرمز مع المشرف لإضافتك إلى مجمعات أو حلقات أخرى بسهولة.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className="px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 self-stretch sm:self-auto justify-center border-2 border-b-4 active:translate-y-[1px]"
            style={
              isCopied
                ? {
                    backgroundColor: '#16A34A',
                    borderColor: '#16A34A',
                    borderBottomColor: '#15803D',
                    color: '#FFFFFF'
                  }
                : {
                    backgroundColor: lightTheme.card,
                    borderColor: lightTheme.accentSoftBorder,
                    borderBottomColor: lightTheme.accent,
                    color: lightTheme.accentInk
                  }
            }
          >
            {isCopied ? (
              <>
                <Check className="w-4 h-4" />
                <span>تم نسخ الرمز!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>نسخ الرمز</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-black" style={{ color: lightTheme.text }}>
                الاسم الرباعي الكامل <span className="text-[#DC2626]">* (إلزامي 4 أسماء)</span>
              </label>
              {name.trim().length > 0 && (
                <span
                  className="text-[10px] px-2 py-0.5 rounded-lg font-black border"
                  style={
                    nameVal.isValid
                      ? { backgroundColor: '#ECFDF5', color: '#15803D', borderColor: '#BBF7D0' }
                      : { backgroundColor: lightTheme.accentSoft, color: lightTheme.accentInk, borderColor: lightTheme.accentSoftBorder }
                  }
                >
                  {nameVal.isValid ? 'رباعي معتمد' : `${nameVal.partsCount}/4 أسماء`}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="مثال: محمد عبد الله بن أحمد المنصور"
                className="w-full border-2 rounded-2xl py-2.5 px-3.5 pr-10 text-sm outline-none transition-colors"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
                dir="rtl"
              />
              <User className="w-4 h-4 absolute right-3.5 top-3.5" style={{ color: lightTheme.accent }} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-black mb-1.5" style={{ color: lightTheme.text }}>
              اسم المستخدم للدخول <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="username"
                className="w-full border-2 rounded-2xl py-2.5 px-3.5 pr-10 text-sm outline-none transition-colors"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
                dir="ltr"
              />
              <ShieldCheck className="w-4 h-4 absolute right-3.5 top-3.5" style={{ color: lightTheme.accent }} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-black mb-1.5" style={{ color: lightTheme.text }}>
                كلمة المرور الجديدة <span className="text-[#DC2626]">*</span>
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border-2 rounded-2xl py-2.5 px-3.5 pr-10 text-sm outline-none transition-colors"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                  dir="rtl"
                />
                <KeyRound className="w-4 h-4 absolute right-3.5 top-3.5" style={{ color: lightTheme.accent }} />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black mb-1.5" style={{ color: lightTheme.text }}>
                تأكيد كلمة المرور <span className="text-[#DC2626]">*</span>
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border-2 rounded-2xl py-2.5 px-3.5 pr-10 text-sm outline-none transition-colors"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                  dir="rtl"
                />
                <Lock className="w-4 h-4 absolute right-3.5 top-3.5" style={{ color: lightTheme.accent }} />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-black mb-1.5" style={{ color: lightTheme.text }}>
              رقم الهاتف / الواتساب
            </label>
            <div className="relative">
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="05xxxxxxxx"
                className="w-full border-2 rounded-2xl py-2.5 px-3.5 pr-10 text-sm outline-none transition-colors"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
                dir="ltr"
              />
              <Phone className="w-4 h-4 absolute right-3.5 top-3.5" style={{ color: lightTheme.accent }} />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-3 border-t" style={{ borderColor: lightTheme.border }}>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 py-3 px-4 rounded-2xl hover:brightness-105 disabled:opacity-50 font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all border-2 border-b-4 active:translate-y-[1px]"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              {isSaving ? (
                <span>جاري الحفظ...</span>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>حفظ التعديلات</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-3 px-5 rounded-2xl border-2 border-b-4 text-xs font-bold transition-all cursor-pointer active:translate-y-[1px] hover:opacity-90"
              style={{
                backgroundColor: lightTheme.card,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.subtext
              }}
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
