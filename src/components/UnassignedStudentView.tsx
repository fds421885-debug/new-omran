import React, { useState } from 'react';
import {
  LogOut,
  RefreshCw,
  Clock,
  BookOpen,
  Info
} from 'lucide-react';
import { AppSettings } from '../types';
import { resolveLightTheme } from '../lib/themeUtils';

interface UnassignedStudentViewProps {
  studentName: string;
  studentPhone?: string;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
  settings?: AppSettings;
}

export const UnassignedStudentView: React.FC<UnassignedStudentViewProps> = ({
  studentName,
  onRefresh,
  onLogout,
  settings
}) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshedOnce, setRefreshedOnce] = useState(false);
  const lightTheme = resolveLightTheme(settings?.theme);

  const handleRefreshClick = async () => {
    setIsRefreshing(true);
    try {
      await onRefresh();
      setRefreshedOnce(true);
      setTimeout(() => setRefreshedOnce(false), 3000);
    } catch {
      // Gracefully silent
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-6"
      style={{ backgroundColor: lightTheme.bg, color: lightTheme.text }}
      dir="rtl"
    >
      <div
        className="w-full max-w-2xl border-2 border-b-4 rounded-3xl p-5 sm:p-10 shadow-sm space-y-6 text-center"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex justify-center">
          <div
            className="w-20 h-20 rounded-2xl border-b-4 flex items-center justify-center shadow-sm"
            style={{
              backgroundColor: lightTheme.accent,
              borderBottomColor: lightTheme.accentShadow,
              color: lightTheme.accentText
            }}
          >
            <BookOpen className="w-10 h-10" />
          </div>
        </div>

        <div className="space-y-2">
          <span
            className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-xl border text-xs font-black"
            style={{
              backgroundColor: lightTheme.accentSoft,
              borderColor: lightTheme.accentSoftBorder,
              color: lightTheme.accentInk
            }}
          >
            <Clock className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
            <span>حساب طالب / ولي أمر — قيد التعيين</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-black font-heading" style={{ color: lightTheme.text }}>
            لم يتم إرفاقك في حلقة قرآنية بعد
          </h2>
          <p className="text-sm max-w-lg mx-auto font-semibold" style={{ color: lightTheme.subtext }}>
            أهلاً بك <span className="font-black" style={{ color: lightTheme.accentInk }}>{studentName}</span> في مجمع الحلقات القرآنية المباركة.
          </p>
        </div>

        <div
          className="border rounded-2xl p-5 text-right space-y-3"
          style={{
            backgroundColor: lightTheme.inputBg,
            borderColor: lightTheme.border
          }}
        >
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 shrink-0 mt-0.5" style={{ color: lightTheme.accent }} />
            <div className="text-xs sm:text-sm leading-relaxed space-y-2 font-medium" style={{ color: lightTheme.text }}>
              <p>
                تم تسجيل وتوثيق بياناتك في المنظومة بنجاح، وبانتظار إرفاق حسابك بإحدى الحلقات من قِبل المشرف المسؤول{' '}
                <strong style={{ color: lightTheme.text }}>({settings?.teacherName || 'المعلم المشرف'})</strong>.
              </p>
              <ul className="text-xs space-y-1 pr-4 list-disc" style={{ color: lightTheme.subtext }}>
                <li>متابعة ورد الحفظ والمراجعة اليومي</li>
                <li>رصد درجات التسميع وأحكام التجويد</li>
                <li>متابعة سجل الحضور والغياب وأوسمة التفوق</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleRefreshClick}
            disabled={isRefreshing}
            className="w-full sm:w-auto min-h-[44px] px-6 py-3 rounded-2xl border-2 border-b-4 font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all hover:brightness-105 disabled:opacity-50"
            style={{
              backgroundColor: lightTheme.accent,
              borderColor: lightTheme.accent,
              borderBottomColor: lightTheme.accentShadow,
              color: lightTheme.accentText
            }}
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'جارٍ التحقق والمزامنة...' : 'التحقق والمزامنة السحابية الآن'}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full sm:w-auto min-h-[44px] px-6 py-3 rounded-2xl hover:bg-[#FEF2F2] border-2 border-b-4 hover:border-[#FECACA] hover:text-[#DC2626] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow,
              color: lightTheme.subtext
            }}
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>

        {refreshedOnce && (
          <div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs border font-bold"
            style={{
              backgroundColor: lightTheme.accentSoft,
              borderColor: lightTheme.accentSoftBorder,
              color: lightTheme.accentInk
            }}
          >
            <Clock className="w-4 h-4" />
            <span>لا زال الحساب في انتظار إرفاقه بحلقة. يرجى مراجعة إدارة الحلقات.</span>
          </div>
        )}
      </div>
    </div>
  );
};
