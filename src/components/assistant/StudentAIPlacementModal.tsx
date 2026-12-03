import React, { useState } from 'react';
import {
  Sparkles,
  User,
  Phone,
  Calendar,
  BookOpen,
  ChevronLeft,
  X,
  Bot,
  BrainCircuit,
  Award
} from 'lucide-react';
import {
  Student,
  QuranComplex,
  Halaqah,
  WaitingListStudent
} from '../../types';
import { OmranDataService } from '../../lib/firebase';
import { AIStudentPlacementInterview } from '../portal/AIStudentPlacementInterview';
import { resolveLightTheme } from '../../lib/themeUtils';

interface StudentAIPlacementModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentInitialData: {
    name: string;
    age: number;
    phone: string;
    parentName: string;
    parentPhones: string[];
    password?: string;
    complexId?: string;
  };
  complexes: QuranComplex[];
  halaqahs: Halaqah[];
  existingStudents: Student[];
  onPlacementComplete: (student: Student, targetComplex: QuranComplex, halaqah: Halaqah) => void;
  onPlacedInWaitingList: (waitingTicket: WaitingListStudent, targetComplex: QuranComplex) => void;
}

export const StudentAIPlacementModal: React.FC<StudentAIPlacementModalProps> = ({
  isOpen,
  onClose,
  studentInitialData,
  complexes,
  halaqahs,
  existingStudents,
  onPlacementComplete,
  onPlacedInWaitingList
}) => {
  const targetComplex = complexes.find(c => c.id === studentInitialData.complexId) || complexes[0] || null;
  const lightTheme = resolveLightTheme(targetComplex?.theme);

  // Local Form state for initial details (if not provided)
  const [formName, setFormName] = useState(studentInitialData.name || '');
  const [formAge, setFormAge] = useState<number>(studentInitialData.age || 11);
  const [formPhone, setFormPhone] = useState(studentInitialData.phone || '');
  const [formParentName, setFormParentName] = useState(studentInitialData.parentName || '');
  const [formParentPhone, setFormParentPhone] = useState(studentInitialData.parentPhones?.[0] || studentInitialData.phone || '');
  const [formMemorizedJuz, setFormMemorizedJuz] = useState<number>(1);
  const [isInterviewActive, setIsInterviewActive] = useState<boolean>(Boolean(studentInitialData.name?.trim()));
  const [formError, setFormError] = useState<string>('');

  if (!isOpen) return null;

  const handleStartDynamicInterview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formName.trim()) {
      setFormError('يرجى كتابة الاسم الثلاثي للطالب للبدء في المقابلة الذكية.');
      return;
    }
    if (!formPhone.trim()) {
      setFormError('يرجى إدخال رقم الهاتف للتواصل وحفظ الحساب.');
      return;
    }
    setIsInterviewActive(true);
  };

  // Build data payload for the interactive interview
  const activeStudentData = {
    studentName: formName.trim() || studentInitialData.name,
    age: formAge || studentInitialData.age || 11,
    phone: formPhone.trim() || studentInitialData.phone,
    parentName: formParentName.trim() || studentInitialData.parentName || `ولي أمر ${formName.trim()}`,
    parentPhone: formParentPhone.trim() || formPhone.trim() || studentInitialData.phone,
    email: `${formPhone.trim()}@omran-quran.com`,
    memorizedJuzList: formMemorizedJuz >= 30
      ? Array.from({ length: 30 }, (_, i) => i + 1)
      : Array.from({ length: Math.max(1, formMemorizedJuz) }, (_, i) => 30 - i),
    notes: 'تمت المقابلة والتسكين بواسطة المساعد القرآني التكيفي الذكي',
    trackingCode: `OMR-AI${Math.floor(1000 + Math.random() * 9000)}`,
    password: studentInitialData.password || '123'
  };

  return (
    <>
      {isInterviewActive && targetComplex ? (
        <AIStudentPlacementInterview
          studentInitialData={activeStudentData}
          complex={targetComplex}
          halaqahs={halaqahs}
          existingStudents={existingStudents}
          onPlacementSuccess={async (newStudent: Student) => {
            try {
              // 1. Direct dual persistence: Firestore and Local cache
              await OmranDataService.saveStudent(newStudent);

              // 2. Real-time broadcast for supervisor
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('omran:students-updated', { detail: newStudent }));
                window.dispatchEvent(new CustomEvent('omran:data-updated', { detail: { type: 'student', payload: newStudent } }));
              }

              const matchedH = halaqahs.find(h => h.id === newStudent.halaqahId) || halaqahs[0];
              onPlacementComplete(newStudent, targetComplex, matchedH);
              onClose();
            } catch (err) {
              console.warn('Placement completion note:', err);
              const matchedH = halaqahs.find(h => h.id === newStudent.halaqahId) || halaqahs[0];
              onPlacementComplete(newStudent, targetComplex, matchedH);
              onClose();
            }
          }}
          onWaitingListAdded={async (waitingEntry: WaitingListStudent) => {
            try {
              const currentWait = targetComplex.waitingList || [];
              const updatedWait = [...currentWait.filter(w => w.id !== waitingEntry.id), waitingEntry];
              const updatedComplex: QuranComplex = {
                ...targetComplex,
                waitingList: updatedWait
              };
              await OmranDataService.saveComplex(updatedComplex);
              onPlacedInWaitingList(waitingEntry, targetComplex);
              onClose();
            } catch (err) {
              console.warn('Waiting list save note:', err);
              onPlacedInWaitingList(waitingEntry, targetComplex);
              onClose();
            }
          }}
          onCancel={onClose}
        />
      ) : (
        /* Introductory Step (Only shown if studentInitialData.name was empty) */
        <div className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto" dir="rtl">
          <div
            className="relative w-full max-w-lg border-2 border-b-4 rounded-3xl shadow-2xl overflow-hidden flex flex-col my-auto transition-all"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow,
              color: lightTheme.text
            }}
          >
            {/* Header */}
            <div
              className="border-b px-5 py-3.5 flex items-center justify-between"
              style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-2xl border-2 flex items-center justify-center shadow-sm"
                  style={{
                    backgroundColor: lightTheme.accentSoft,
                    borderColor: lightTheme.accentSoftBorder,
                    color: lightTheme.accent
                  }}
                >
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black font-heading flex items-center gap-2" style={{ color: lightTheme.text }}>
                    <span>تحديد المستوى والتسكين الذكي</span>
                  </h3>
                  <p className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
                    {targetComplex?.name || 'مجمع القرآن الكريم'} • تقييم تفاعلي وبناء خطة الأسبوع الأول
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl cursor-pointer"
                style={{ color: lightTheme.subtext }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleStartDynamicInterview} className="p-5 sm:p-6 space-y-4 text-xs">
              <div
                className="p-3.5 rounded-2xl border space-y-1"
                style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder }}
              >
                <span className="font-black text-xs flex items-center gap-1.5" style={{ color: lightTheme.accentInk }}>
                  <Sparkles className="w-4 h-4" />
                  <span>اختبار تفاعلي وتقييم صوتي ذكي بنظام أكمل!</span>
                </span>
                <p className="text-[11px] font-bold leading-relaxed" style={{ color: lightTheme.subtext }}>
                  يقيس مستوى الطالب في الحفظ والتجويد ونطق الحركات عبر التلاوة الصوتية المباشرة ويرسم خطة الأسبوع الأول آلياً.
                </p>
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs font-black">
                  {formError}
                </div>
              )}

              {/* Student Name */}
              <div className="space-y-1">
                <label className="font-black block">اسم الطالب (الاسم الثلاثي):</label>
                <div className="relative">
                  <User className="w-4 h-4 absolute right-3 top-3" style={{ color: lightTheme.subtext }} />
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    placeholder="مثال: عبد الرحمن محمد القحطاني"
                    className="w-full border-2 rounded-xl pr-9 pl-3 py-2.5 font-bold outline-none text-xs"
                    style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                  />
                </div>
              </div>

              {/* Age and Memorized Juz */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-black block">عمر الطالب (سنوات):</label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 absolute right-3 top-3" style={{ color: lightTheme.subtext }} />
                    <input
                      type="number"
                      min={4}
                      max={80}
                      value={formAge}
                      onChange={e => setFormAge(Number(e.target.value))}
                      className="w-full border-2 rounded-xl pr-9 pl-3 py-2.5 font-bold outline-none text-xs"
                      style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-black block">كم جزءاً يحفظ تقريباً؟</label>
                  <div className="relative">
                    <BookOpen className="w-4 h-4 absolute right-3 top-3" style={{ color: lightTheme.subtext }} />
                    <select
                      value={formMemorizedJuz}
                      onChange={e => setFormMemorizedJuz(Number(e.target.value))}
                      className="w-full border-2 rounded-xl pr-9 pl-3 py-2.5 font-bold outline-none text-xs cursor-pointer"
                      style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                    >
                      <option value={1}>جزء واحد (جزء عم)</option>
                      <option value={3}>٣ أجزاء</option>
                      <option value={5}>٥ أجزاء</option>
                      <option value={10}>١٠ أجزاء</option>
                      <option value={15}>١٥ جزءاً</option>
                      <option value={20}>٢٠ جزءاً</option>
                      <option value={25}>٢٥ جزءاً</option>
                      <option value={30}>٣٠ جزءاً (خاتم للقرآن الكريم كاملاً)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Phone and Parent */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-black block">رقم الهاتف:</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute right-3 top-3" style={{ color: lightTheme.subtext }} />
                    <input
                      type="tel"
                      required
                      value={formPhone}
                      onChange={e => setFormPhone(e.target.value)}
                      placeholder="05xxxxxxxx"
                      className="w-full border-2 rounded-xl pr-9 pl-3 py-2.5 font-bold outline-none text-xs font-mono"
                      style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-black block">اسم ولي الأمر:</label>
                  <input
                    type="text"
                    value={formParentName}
                    onChange={e => setFormParentName(e.target.value)}
                    placeholder="اختياري"
                    className="w-full border-2 rounded-xl px-3 py-2.5 font-bold outline-none text-xs"
                    style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                  />
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-2xl font-black text-xs sm:text-sm border-2 border-b-4 shadow-md cursor-pointer transition-all flex items-center justify-center gap-2 active:translate-y-0.5"
                  style={{
                    backgroundColor: lightTheme.accent,
                    borderColor: lightTheme.accent,
                    borderBottomColor: lightTheme.accentShadow,
                    color: lightTheme.accentText
                  }}
                >
                  <BrainCircuit className="w-5 h-5" />
                  <span>بدء اختبار تحديد المستوى الذكي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
