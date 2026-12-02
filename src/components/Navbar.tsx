import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  LogOut,
  UserCheck,
  Calendar,
  Sparkles,
  ShieldCheck,
  Layers,
  ChevronDown,
  Building2,
  Check,
  X,
  UserCog,
  UserPlus,
  Menu,
  RefreshCw
} from 'lucide-react';
import { UserRole, AppSettings, Halaqah, QuranComplex, TeacherAccount } from '../types';
import { darkenHex, getContrastTextColor, resolveLightTheme } from '../lib/themeUtils';
import { resolveTeacherRank, RANK_HIERARCHY } from '../lib/rankUtils';

interface NavbarProps {
  currentUser: { username: string; role: UserRole; studentId?: string } | null;
  currentTeacher?: TeacherAccount | null;
  onLinkGoogleTeacher?: () => Promise<void>;
  onUnlinkGoogleTeacher?: () => Promise<void>;
  isLinkingGoogleTeacher?: boolean;
  onLogout: () => void;
  settings: AppSettings;
  studentsCount: number;
  teachersCount?: number;
  complexesCount?: number;
  complexName?: string;
  activeComplex?: QuranComplex | null;
  availableComplexes?: QuranComplex[];
  activeComplexId?: string;
  onSwitchComplex?: (complexId: string) => void;
  onOpenMultiComplexModal?: () => void;
  canSwitchComplex?: boolean;
  halaqahs?: Halaqah[];
  assignedHalaqahs?: Halaqah[];
  isSupervisor?: boolean;
  isDeveloper?: boolean;
  pendingApplicationsCount?: number;
  onOpenApplications?: () => void;
  activeHalaqahId?: string;
  onSwitchHalaqah?: (halaqahId: string) => void;
  onOpenTeacherManagement?: () => void;
  onOpenSettings?: () => void;
  onOpenComplexManagement?: () => void;
  onOpenPrivacyPolicy?: () => void;
  onOpenEditAccount?: () => void;
  onOpenSidebar?: () => void;
  activeSectionTitle?: string;
  isSyncing?: boolean;
  onRefreshSync?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  currentTeacher,
  onLinkGoogleTeacher,
  onUnlinkGoogleTeacher,
  isLinkingGoogleTeacher = false,
  onLogout,
  settings,
  studentsCount,
  complexName,
  activeComplex,
  availableComplexes = [],
  activeComplexId,
  onSwitchComplex,
  onOpenMultiComplexModal,
  canSwitchComplex = false,
  halaqahs = [],
  assignedHalaqahs = [],
  isSupervisor = false,
  isDeveloper = false,
  pendingApplicationsCount = 0,
  onOpenApplications,
  activeHalaqahId,
  onSwitchHalaqah,
  onOpenSettings,
  onOpenComplexManagement,
  onOpenPrivacyPolicy,
  onOpenEditAccount,
  onOpenSidebar,
  isSyncing = false,
  onRefreshSync
}) => {
  const effectiveLogoUrl = (activeComplex?.logoUrl || settings?.themeLogoUrl || '').trim();
  const [logoImgFailed, setLogoImgFailed] = React.useState(false);

  React.useEffect(() => {
    setLogoImgFailed(false);
  }, [effectiveLogoUrl]);

  const [isComplexMenuOpen, setIsComplexMenuOpen] = React.useState(false);
  const [isHalaqahMenuOpen, setIsHalaqahMenuOpen] = React.useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = React.useState(false);
  const complexMenuRef = React.useRef<HTMLDivElement>(null);
  const halaqahMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (complexMenuRef.current && !complexMenuRef.current.contains(e.target as Node)) {
        setIsComplexMenuOpen(false);
      }
      if (halaqahMenuRef.current && !halaqahMenuRef.current.contains(e.target as Node)) {
        setIsHalaqahMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsComplexMenuOpen(false);
        setIsHalaqahMenuOpen(false);
        setIsAccountMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const todayArabic = new Intl.DateTimeFormat('ar-SA', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  }).format(new Date());

  const selectableHalaqahs = isSupervisor ? halaqahs : assignedHalaqahs;
  const currentHalaqah = halaqahs.find(h => h.id === activeHalaqahId) || selectableHalaqahs[0] || halaqahs[0];
  const displayHalaqahName = currentHalaqah ? currentHalaqah.name : settings.halaqahName;
  const displayComplexName = activeComplex?.name || complexName || settings.complexName || 'مجمع تحفيظ القرآن الكريم';

  const currentComplex = availableComplexes.find(c => c.id === activeComplexId) || availableComplexes[0];
  const currentComplexTitle = currentComplex ? currentComplex.name : displayComplexName;

  const selectedHalaqahItem = halaqahs.find(h => h.id === activeHalaqahId);
  const selectedHalaqahTitle = (activeHalaqahId === 'all' || !activeHalaqahId)
    ? (isDeveloper ? 'جميع الحلقات والمجمعات' : 'جميع الحلقات')
    : (selectedHalaqahItem ? selectedHalaqahItem.name : displayHalaqahName);

  const selectedAssignedHalaqah = assignedHalaqahs.find(h => h.id === activeHalaqahId) || assignedHalaqahs[0];
  const selectedAssignedTitle = (activeHalaqahId === 'all')
    ? 'جميع حلقاتي'
    : selectedAssignedHalaqah
    ? selectedAssignedHalaqah.name
    : 'اختر الحلقة';

  // Active Complex Theme Tokens
  const lightTheme = resolveLightTheme(activeComplex?.theme || settings?.theme);
  const themeAccent = lightTheme.accent;
  const themeAccentShadow = lightTheme.accentShadow;
  const contrastOnAccent = lightTheme.accentText;
  const primaryTextColor = getContrastTextColor(lightTheme.primary);

  const userRankId = currentUser?.role === 'admin'
    ? resolveTeacherRank(currentTeacher, isDeveloper, isSupervisor)
    : 'student';
  const rankMeta = RANK_HIERARCHY[userRankId];

  return (
    <header
      className="sticky top-0 z-50 backdrop-blur-md border-b-2 px-2.5 sm:px-5 lg:px-6 h-16 flex items-center w-full max-w-full transition-colors"
      style={{
        backgroundColor: lightTheme.primary,
        borderColor: lightTheme.border,
        color: primaryTextColor
      }}
      dir="rtl"
    >
      <div className="w-full max-w-[1600px] mx-auto flex items-center justify-between gap-2 sm:gap-3 min-w-0">
        {/* ZONE 1 (Right in RTL): Sidebar Trigger + Brand + Complex & Halaqah Switchers */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {currentUser?.role === 'admin' && onOpenSidebar && (
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="فتح قائمة الأقسام"
              className="lg:hidden flex items-center justify-center w-11 h-11 rounded-xl border-2 border-b-4 hover:border-[var(--omran-accent)] active:translate-y-[1px] shrink-0 cursor-pointer transition-colors"
              style={{
                backgroundColor: lightTheme.card,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.text
              }}
            >
              <Menu className="w-5 h-5" style={{ color: themeAccent }} />
            </button>
          )}

          {/* Brand Emblem + Responsive Title */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink">
            <div
              className="w-10 h-10 rounded-xl border-2 border-b-4 overflow-hidden shrink-0 flex items-center justify-center shadow-xs"
              style={{
                backgroundColor: effectiveLogoUrl && !logoImgFailed ? lightTheme.card : themeAccent,
                borderColor: effectiveLogoUrl && !logoImgFailed ? lightTheme.border : themeAccent,
                borderBottomColor: effectiveLogoUrl && !logoImgFailed ? lightTheme.cardShadow : themeAccentShadow,
                color: contrastOnAccent
              }}
            >
              {effectiveLogoUrl && !logoImgFailed ? (
                <img
                  src={effectiveLogoUrl}
                  alt="منظومة عُمْرَان"
                  onError={() => setLogoImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0 max-w-[140px] sm:max-w-[175px]">
              <h1 className="text-xs sm:text-sm font-black font-heading truncate leading-tight" style={{ color: primaryTextColor }}>
                منظومة عُمْرَان
              </h1>
              <p className="text-[10px] sm:text-[11px] font-bold truncate opacity-75" style={{ color: primaryTextColor }}>
                {displayComplexName}
              </p>
            </div>
          </div>

          {/* Complex Switcher (Desktop & Tablet >= sm; mobile uses roomy quick bar / sidebar) */}
          {canSwitchComplex && availableComplexes.length > 1 && onSwitchComplex && (
            <div className="relative hidden sm:flex items-center shrink-0" ref={complexMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setIsComplexMenuOpen(prev => !prev);
                  setIsHalaqahMenuOpen(false);
                }}
                className="flex items-center gap-1.5 text-xs font-black rounded-xl px-2.5 h-10 cursor-pointer border-2 border-b-4 transition-all active:translate-y-[1px] max-w-[155px] lg:max-w-[190px] whitespace-nowrap hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  borderBottomColor: lightTheme.cardShadow,
                  color: lightTheme.text
                }}
                title="التبديل بين المجمعات القرآنية"
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" style={{ color: themeAccent }} />
                <span className="truncate">{currentComplexTitle}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform opacity-70 ${isComplexMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence>
                {isComplexMenuOpen && (
                  <>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="fixed inset-0 z-[60] bg-slate-900/20"
                      onClick={() => setIsComplexMenuOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -8 }}
                      transition={{ duration: 0.16 }}
                      className="fixed inset-x-3 top-[68px] sm:inset-x-auto sm:absolute sm:top-full sm:mt-2 sm:right-0 z-[70] w-auto sm:min-w-[270px] rounded-2xl border-2 border-b-4 shadow-xl p-2.5"
                      style={{
                        backgroundColor: lightTheme.card,
                        borderColor: lightTheme.border,
                        borderBottomColor: lightTheme.cardShadow,
                        color: lightTheme.text
                      }}
                    >
                      <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b" style={{ borderColor: lightTheme.border }}>
                        <span className="text-xs font-black" style={{ color: lightTheme.accentInk }}>
                          اختر المجمع القرآني
                        </span>
                        <span className="text-[10px] font-bold tabular-nums" style={{ color: lightTheme.subtext }}>
                          {availableComplexes.length} مجمعات
                        </span>
                      </div>
                      <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto scrollbar-thin">
                        {availableComplexes.map(c => {
                          const isSelected = (activeComplexId || availableComplexes[0]?.id) === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                onSwitchComplex(c.id);
                                setIsComplexMenuOpen(false);
                              }}
                              className="w-full text-right px-3 py-2.5 rounded-xl font-black text-xs flex items-center justify-between border-2 transition-all cursor-pointer"
                              style={
                                isSelected
                                  ? {
                                      backgroundColor: themeAccent,
                                      borderColor: themeAccent,
                                      color: contrastOnAccent
                                    }
                                  : {
                                      backgroundColor: lightTheme.inputBg,
                                      borderColor: lightTheme.border,
                                      color: lightTheme.text
                                    }
                              }
                            >
                              <span className="truncate">{c.name}</span>
                              {isSelected && <Check className="w-4 h-4 shrink-0" />}
                            </button>
                          );
                        })}
                        {onOpenMultiComplexModal && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsComplexMenuOpen(false);
                              onOpenMultiComplexModal();
                            }}
                            className="w-full text-center px-3 py-2.5 mt-1 rounded-xl text-[11px] font-black border cursor-pointer hover:brightness-95"
                            style={{
                              backgroundColor: lightTheme.accentSoft,
                              borderColor: lightTheme.accentSoftBorder,
                              color: lightTheme.accentInk
                            }}
                          >
                            عرض بطاقات جميع المجمعات
                          </button>
                        )}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Halaqah Switcher (Desktop & Tablet >= sm; mobile uses roomy quick bar / sidebar) */}
          {currentUser?.role === 'admin' && onSwitchHalaqah && (isSupervisor ? halaqahs.length > 0 : assignedHalaqahs.length > 0) && (
            <div className="relative hidden sm:flex items-center shrink-0" ref={halaqahMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setIsHalaqahMenuOpen(prev => !prev);
                  setIsComplexMenuOpen(false);
                }}
                className="flex items-center gap-1.5 text-xs font-black rounded-xl px-2.5 h-10 cursor-pointer border-2 border-b-4 transition-all active:translate-y-[1px] max-w-[155px] lg:max-w-[190px] whitespace-nowrap hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  borderBottomColor: lightTheme.cardShadow,
                  color: lightTheme.text
                }}
                title="التبديل بين الحلقات"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: themeAccent }} />
                <span className="truncate">{isSupervisor ? selectedHalaqahTitle : selectedAssignedTitle}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform opacity-70 ${isHalaqahMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence>
                {isHalaqahMenuOpen && (
                  <>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="fixed inset-0 z-[60] bg-slate-900/20"
                      onClick={() => setIsHalaqahMenuOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -8 }}
                      transition={{ duration: 0.16 }}
                      className="fixed inset-x-3 top-[68px] sm:inset-x-auto sm:absolute sm:top-full sm:mt-2 sm:right-0 z-[70] w-auto sm:min-w-[260px] rounded-2xl border-2 border-b-4 shadow-xl p-2.5"
                      style={{
                        backgroundColor: lightTheme.card,
                        borderColor: lightTheme.border,
                        borderBottomColor: lightTheme.cardShadow,
                        color: lightTheme.text
                      }}
                    >
                      <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b" style={{ borderColor: lightTheme.border }}>
                        <span className="text-xs font-black" style={{ color: lightTheme.accentInk }}>
                          اختر الحلقة القرآنية
                        </span>
                        <span className="text-[10px] font-bold tabular-nums" style={{ color: lightTheme.subtext }}>
                          {selectableHalaqahs.length} حلقات
                        </span>
                      </div>
                      <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto scrollbar-thin">
                        <button
                          type="button"
                          onClick={() => {
                            onSwitchHalaqah('all');
                            setIsHalaqahMenuOpen(false);
                          }}
                          className="w-full text-right px-3 py-2.5 rounded-xl font-black text-xs flex items-center justify-between border-2 transition-all cursor-pointer"
                          style={
                            (activeHalaqahId === 'all' || !activeHalaqahId)
                              ? { backgroundColor: themeAccent, borderColor: themeAccent, color: contrastOnAccent }
                              : { backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }
                          }
                        >
                          <span className="flex items-center gap-2 truncate">
                            <Layers className="w-3.5 h-3.5 shrink-0" />
                            <span>{isSupervisor ? 'الكل (جميع الحلقات)' : 'الكل (حلقاتي)'}</span>
                          </span>
                          {(activeHalaqahId === 'all' || !activeHalaqahId) && <Check className="w-4 h-4 shrink-0" />}
                        </button>

                        {selectableHalaqahs.map(h => {
                          const isSelected = activeHalaqahId === h.id;
                          return (
                            <button
                              key={h.id}
                              type="button"
                              onClick={() => {
                                onSwitchHalaqah(h.id);
                                setIsHalaqahMenuOpen(false);
                              }}
                              className="w-full text-right px-3 py-2.5 rounded-xl font-black text-xs flex items-center justify-between border-2 transition-all cursor-pointer"
                              style={
                                isSelected
                                  ? { backgroundColor: themeAccent, borderColor: themeAccent, color: contrastOnAccent }
                                  : { backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }
                              }
                            >
                              <span className="truncate">{h.name}</span>
                              {isSelected && <Check className="w-4 h-4 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* ZONE 2 (Center - Clean Subtle Metrics on Large Desktop Only) */}
        <div className="hidden xl:flex items-center gap-4 text-xs font-bold shrink-0 whitespace-nowrap" style={{ color: primaryTextColor }}>
          {currentUser?.role === 'admin' && (
            <span className="inline-flex items-center gap-1.5 tabular-nums opacity-85">
              <UserCheck className="w-4 h-4" style={{ color: themeAccent }} />
              <strong>{studentsCount}</strong>
              <span>طالباً</span>
            </span>
          )}
          <span className="opacity-30">|</span>
          <span className="inline-flex items-center gap-1.5 opacity-85">
            <Calendar className="w-4 h-4" style={{ color: themeAccent }} />
            <span>{todayArabic}</span>
          </span>
        </div>

        {/* ZONE 3 (Left in RTL): Clean Separated Actions + Direct Logout + Account Popover */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onRefreshSync && (
            <button
              type="button"
              onClick={onRefreshSync}
              disabled={isSyncing}
              aria-label="تحديث البيانات سحابياً"
              title="تحديث البيانات سحابياً"
              className="hidden sm:flex items-center justify-center w-10 h-10 rounded-xl border-2 border-b-4 cursor-pointer transition-all active:translate-y-[1px] disabled:opacity-60 shrink-0 hover:bg-[var(--omran-accent-soft)]"
              style={{
                backgroundColor: lightTheme.card,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow
              }}
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} style={{ color: themeAccent }} />
            </button>
          )}

          {currentUser?.role === 'admin' && (isSupervisor || isDeveloper) && onOpenApplications && pendingApplicationsCount > 0 && (
            <button
              type="button"
              onClick={onOpenApplications}
              title="طلبات الانضمام الجديدة"
              className="flex items-center gap-1 px-2.5 h-10 rounded-xl border-2 border-b-4 text-xs font-black cursor-pointer active:translate-y-[1px] whitespace-nowrap shrink-0 hover:brightness-105"
              style={{
                backgroundColor: themeAccent,
                borderColor: themeAccent,
                borderBottomColor: themeAccentShadow,
                color: contrastOnAccent
              }}
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span className="tabular-nums">{pendingApplicationsCount}</span>
            </button>
          )}

          {currentUser?.role === 'admin' && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('omran:open_ai_assistant'))}
              aria-label="المساعد القرآني الذكي"
              title="المساعد القرآني الذكي"
              className="flex items-center justify-center gap-1.5 w-10 md:w-auto md:px-3 h-10 rounded-xl border-2 border-b-4 text-xs font-black cursor-pointer transition-all active:translate-y-[1px] hover:brightness-105 whitespace-nowrap shrink-0"
              style={{
                backgroundColor: themeAccent,
                borderColor: themeAccent,
                borderBottomColor: themeAccentShadow,
                color: contrastOnAccent
              }}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline">المساعد الذكي</span>
            </button>
          )}

          {currentUser && (
            <button
              type="button"
              onClick={() => setIsAccountMenuOpen(prev => !prev)}
              aria-label="الحساب والإعدادات"
              className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 h-10 rounded-xl border-2 border-b-4 cursor-pointer transition-all active:translate-y-[1px] shrink-0 hover:bg-[var(--omran-accent-soft)]"
              style={{
                backgroundColor: lightTheme.card,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.text
              }}
              title="الحساب والإعدادات"
            >
              <div
                className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0"
                style={{
                  backgroundColor: rankMeta.accentHex,
                  color: rankMeta.textOnAccent
                }}
              >
                {(currentUser.username || 'م').trim().charAt(0) || 'م'}
              </div>
              <span className="hidden md:inline text-xs font-black max-w-[105px] truncate whitespace-nowrap" style={{ color: lightTheme.text }}>
                {currentUser.username || 'مستخدم'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 opacity-65 transition-transform duration-200 ${isAccountMenuOpen ? 'rotate-180' : ''}`}
                style={{ color: lightTheme.subtext }}
              />
            </button>
          )}

          {currentUser && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="flex items-center justify-center gap-1.5 w-10 lg:w-auto lg:px-3 h-10 rounded-xl bg-[#FEF2F2] hover:bg-[#DC2626] text-[#DC2626] hover:text-white border-2 border-[#FECACA] hover:border-[#DC2626] border-b-4 border-b-[#FCA5A5] hover:border-b-[#991B1B] text-xs font-black cursor-pointer transition-all active:translate-y-[1px] shrink-0 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline">خروج</span>
            </button>
          )}
        </div>
      </div>

      {/* Dynamic Themed Account & Settings Popover */}
      <AnimatePresence>
        {isAccountMenuOpen && currentUser && (
          <div className="fixed inset-0 z-[120] flex items-start justify-end p-3 sm:p-4 pt-[70px]">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
              onClick={() => setIsAccountMenuOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -8 }}
              transition={{ duration: 0.16 }}
              className="relative z-10 w-[calc(100vw-1.5rem)] max-w-80 max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-2xl border-2 border-b-4 p-4 space-y-3 shadow-xl"
              style={{
                backgroundColor: lightTheme.card,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.text
              }}
              dir="rtl"
            >
              <div className="flex items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: lightTheme.border }}>
                <div className="min-w-0">
                  <div className="text-sm font-black truncate" style={{ color: lightTheme.text }}>{currentUser.username}</div>
                  <span
                    className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded-lg font-black"
                    style={{
                      backgroundColor: rankMeta.softBgHex,
                      color: rankMeta.textOnSoftHex,
                      border: `1px solid ${rankMeta.softBorderHex}`
                    }}
                  >
                    {rankMeta.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAccountMenuOpen(false)}
                  aria-label="إغلاق قائمة الحساب"
                  className="p-2 rounded-xl hover:bg-[var(--omran-accent-soft)] cursor-pointer shrink-0"
                  style={{ color: lightTheme.subtext }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                {onRefreshSync && (
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onRefreshSync();
                    }}
                    className="sm:hidden w-full flex items-center gap-2.5 px-3 min-h-[44px] rounded-xl text-xs font-black border hover:bg-[var(--omran-accent-soft)] cursor-pointer text-right transition-colors"
                    style={{
                      backgroundColor: lightTheme.inputBg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  >
                    <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} style={{ color: themeAccent }} />
                    <span>تحديث ومزامنة البيانات السحابية</span>
                  </button>
                )}

                {currentUser.role === 'admin' && (
                  <button
                    type="button"
                    disabled={isLinkingGoogleTeacher}
                    onClick={async () => {
                      setIsAccountMenuOpen(false);
                      if (currentTeacher?.isGoogleLinked) {
                        if (onUnlinkGoogleTeacher) await onUnlinkGoogleTeacher();
                      } else if (onLinkGoogleTeacher) {
                        await onLinkGoogleTeacher();
                      }
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 min-h-[44px] rounded-xl text-xs font-black border hover:bg-[var(--omran-accent-soft)] cursor-pointer text-right transition-colors"
                    style={{
                      backgroundColor: lightTheme.inputBg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span className="truncate">{currentTeacher?.isGoogleLinked ? 'فصل حساب Google' : 'ربط حساب Google'}</span>
                    </span>
                    {currentTeacher?.isGoogleLinked && (
                      <span className="text-[10px] font-black text-[#16A34A] shrink-0">متصل ✓</span>
                    )}
                  </button>
                )}

                {currentUser.role === 'admin' && onOpenEditAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onOpenEditAccount();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 min-h-[44px] rounded-xl text-xs font-black hover:bg-[var(--omran-accent-soft)] cursor-pointer text-right transition-colors"
                    style={{ color: lightTheme.text }}
                  >
                    <UserCog className="w-4 h-4 shrink-0" style={{ color: themeAccent }} />
                    <span>تعديل بيانات الحساب والرمز الفريد</span>
                  </button>
                )}

                {currentUser.role === 'admin' && isSupervisor && onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onOpenSettings();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 min-h-[44px] rounded-xl text-xs font-black hover:bg-[var(--omran-accent-soft)] cursor-pointer text-right transition-colors"
                    style={{ color: lightTheme.text }}
                  >
                    <Layers className="w-4 h-4 shrink-0" style={{ color: themeAccent }} />
                    <span>إعدادات المجمع والحلقات والثيم</span>
                  </button>
                )}

                {currentUser.role === 'admin' && (isDeveloper || isSupervisor) && onOpenApplications && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onOpenApplications();
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 min-h-[44px] rounded-xl text-xs font-black hover:bg-[var(--omran-accent-soft)] cursor-pointer text-right transition-colors"
                    style={{ color: lightTheme.text }}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <UserPlus className="w-4 h-4 shrink-0" style={{ color: themeAccent }} />
                      <span>طلبات الانضمام وبوابة المجمع</span>
                    </span>
                    {pendingApplicationsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#DC2626] text-white text-[10px] font-black tabular-nums shrink-0">
                        {pendingApplicationsCount}
                      </span>
                    )}
                  </button>
                )}

                {currentUser.role === 'admin' && (isDeveloper || isSupervisor) && onOpenComplexManagement && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onOpenComplexManagement();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 min-h-[44px] rounded-xl text-xs font-black hover:bg-[var(--omran-accent-soft)] cursor-pointer text-right transition-colors"
                    style={{ color: lightTheme.text }}
                  >
                    <Building2 className="w-4 h-4 shrink-0" style={{ color: themeAccent }} />
                    <span>إدارة المجمعات القرآنية</span>
                  </button>
                )}

                {onOpenPrivacyPolicy && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onOpenPrivacyPolicy();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 min-h-[44px] rounded-xl text-xs font-black hover:bg-[var(--omran-accent-soft)] cursor-pointer text-right transition-colors"
                    style={{ color: lightTheme.text }}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: themeAccent }} />
                    <span>سياسة الخصوصية</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsAccountMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 min-h-[44px] mt-2 rounded-xl text-xs font-black bg-[#DC2626] hover:bg-[#B91C1C] text-white border-b-4 border-[#991B1B] cursor-pointer active:translate-y-[1px]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </header>
  );
};
