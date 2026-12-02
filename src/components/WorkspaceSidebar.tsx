import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronRight,
  ChevronLeft,
  X,
  ShieldCheck,
  Crown,
  BookOpen,
  GraduationCap,
  LogOut
} from 'lucide-react';
import { QuranComplex } from '../types';
import { darkenHex, resolveLightTheme } from '../lib/themeUtils';
import { PlatformRankId, RANK_HIERARCHY, SIDEBAR_NAV_GROUPS } from '../lib/rankUtils';

export interface WorkspaceNavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  badge?: number;
}

interface WorkspaceSidebarProps {
  navItems: WorkspaceNavItem[];
  activeTab: string;
  onNavigateTab: (tabId: string) => void;
  rankId: PlatformRankId;
  currentUserName: string;
  activeComplex?: QuranComplex | null;
  onLogout?: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const RANK_ICON: Record<PlatformRankId, React.ElementType> = {
  developer: Crown,
  supervisor: ShieldCheck,
  teacher: BookOpen,
  student: GraduationCap
};

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  navItems,
  activeTab,
  onNavigateTab,
  rankId,
  currentUserName,
  activeComplex,
  onLogout,
  isMobileOpen,
  onCloseMobile
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const lightTheme = resolveLightTheme(activeComplex?.theme);
  const themeAccent = lightTheme.accent;
  const themeAccentShadow = lightTheme.accentShadow;

  const rankMeta = RANK_HIERARCHY[rankId];
  const RankIcon = RANK_ICON[rankId];
  const navMap = new Map(navItems.map(item => [item.id, item]));

  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const renderSidebarBody = (mobileMode: boolean) => {
    const compact = !mobileMode && isCollapsed;

    return (
      <div
        className="flex flex-col h-full overflow-hidden transition-colors"
        style={{
          backgroundColor: lightTheme.card,
          color: lightTheme.text
        }}
      >
        {/* Sidebar Header */}
        <div
          className="px-3.5 py-3 border-b-2 flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: lightTheme.border }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl border-2 border-b-4 flex items-center justify-center shrink-0"
              style={{
                backgroundColor: themeAccent,
                borderColor: themeAccent,
                borderBottomColor: themeAccentShadow,
                color: lightTheme.accentText
              }}
            >
              <BookOpen className="w-4 h-4" />
            </div>
            {!compact && (
              <div className="min-w-0">
                <div className="text-sm font-black font-heading truncate" style={{ color: lightTheme.text }}>
                  أقسام المنظومة
                </div>
                <div className="text-[11px] font-bold truncate" style={{ color: lightTheme.subtext }}>
                  {activeComplex?.name || 'منظومة عمران'}
                </div>
              </div>
            )}
          </div>

          {mobileMode ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="إغلاق القائمة الجانبية"
              className="w-10 h-10 flex items-center justify-center rounded-xl border-2 border-b-4 cursor-pointer shrink-0 active:translate-y-[1px]"
              style={{
                backgroundColor: lightTheme.inputBg,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.text
              }}
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsCollapsed(prev => !prev)}
              aria-label={compact ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
              title={compact ? 'توسيع القائمة' : 'تصغير القائمة'}
              className="p-1.5 rounded-xl border-2 border-b-4 hover:border-[var(--omran-accent)] transition-all cursor-pointer shrink-0 active:translate-y-[1px]"
              style={{
                backgroundColor: lightTheme.inputBg,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.subtext
              }}
            >
              {compact ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Full-Height Scrollable Navigation Area */}
        <nav
          className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 space-y-4 scrollbar-thin"
          aria-label="الأقسام الرئيسية"
        >
          {/* Compact Inline User Rank Chip */}
          {!compact ? (
            <div
              className="px-3 py-2 rounded-xl border flex items-center justify-between gap-2"
              style={{
                backgroundColor: rankMeta.softBgHex,
                borderColor: rankMeta.softBorderHex
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: rankMeta.accentHex,
                    color: rankMeta.textOnAccent
                  }}
                >
                  <RankIcon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#0F172A] truncate">
                    {currentUserName}
                  </div>
                  <div className="text-[10px] font-bold truncate" style={{ color: rankMeta.textOnSoftHex }}>
                    {rankMeta.shortLabel}
                  </div>
                </div>
              </div>
              <span
                className="text-[10px] px-2 py-0.5 rounded-md font-black shrink-0 tabular-nums bg-white border"
                style={{
                  borderColor: rankMeta.softBorderHex,
                  color: rankMeta.textOnSoftHex
                }}
              >
                رتبة {rankMeta.tier}
              </span>
            </div>
          ) : (
            <div className="flex justify-center" title={`${currentUserName} — ${rankMeta.label}`}>
              <div
                className="w-10 h-10 rounded-xl border-b-4 flex items-center justify-center"
                style={{
                  backgroundColor: rankMeta.accentHex,
                  borderBottomColor: rankMeta.shadowHex,
                  color: rankMeta.textOnAccent
                }}
              >
                <RankIcon className="w-5 h-5" />
              </div>
            </div>
          )}

          {/* Organized Navigation Groups */}
          {SIDEBAR_NAV_GROUPS.map(group => {
            const groupItems = group.items
              .map(id => navMap.get(id))
              .filter((item): item is WorkspaceNavItem => Boolean(item));

            if (groupItems.length === 0) return null;

            return (
              <div key={group.id} className="space-y-1.5">
                {!compact && (
                  <div className="px-2 text-[10px] font-black tracking-wide" style={{ color: lightTheme.subtext }}>
                    {group.title}
                  </div>
                )}
                <div className="space-y-1">
                  {groupItems.map(item => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavigateTab(item.id);
                          if (mobileMode) onCloseMobile();
                        }}
                        title={compact ? item.label : undefined}
                        className={`w-full min-h-[44px] flex items-center ${
                          compact ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                        } rounded-2xl text-xs font-black border-2 transition-all cursor-pointer select-none whitespace-nowrap shrink-0 active:translate-y-[1px] ${
                          isActive
                            ? 'border-b-4'
                            : 'border-transparent hover:bg-[var(--omran-input-bg)]'
                        }`}
                        style={
                          isActive
                            ? {
                                backgroundColor: lightTheme.accentSoft,
                                borderColor: lightTheme.accentSoftBorder,
                                borderBottomColor: themeAccent,
                                color: lightTheme.accentInk
                              }
                            : {
                                color: lightTheme.text
                              }
                        }
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className="w-4 h-4 shrink-0"
                            style={{ color: isActive ? themeAccent : lightTheme.subtext }}
                          />
                          {!compact && <span className="truncate">{item.label}</span>}
                        </span>
                        {!compact && item.badge !== undefined && (
                          <span
                            className="text-[10px] px-2 py-0.5 rounded-lg font-black tabular-nums shrink-0"
                            style={
                              isActive
                                ? {
                                    backgroundColor: themeAccent,
                                    color: lightTheme.accentText
                                  }
                                : {
                                    backgroundColor: lightTheme.inputBg,
                                    color: lightTheme.subtext
                                  }
                            }
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Minimal Single-Button Footer: Logout Only */}
        {onLogout && (
          <div
            className="p-3 border-t-2 shrink-0"
            style={{
              backgroundColor: lightTheme.inputBg,
              borderColor: lightTheme.border
            }}
          >
            <button
              type="button"
              onClick={() => {
                if (mobileMode) onCloseMobile();
                onLogout();
              }}
              title="تسجيل الخروج"
              className={`w-full min-h-[44px] flex items-center ${
                compact ? 'justify-center px-2 py-2' : 'justify-center gap-2 px-3 py-2'
              } rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] border-2 border-[#DC2626] border-b-4 border-b-[#991B1B] text-white text-xs font-black transition-all cursor-pointer active:translate-y-[1px]`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!compact && <span>تسجيل الخروج</span>}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky RTL Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-16 h-[calc(100dvh-64px)] border-l-2 transition-all duration-200 z-30 ${
          isCollapsed ? 'w-20' : 'w-68'
        }`}
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border
        }}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <AnimatePresence>
        {isMobileOpen && (
          <div className="fixed inset-0 z-[110] lg:hidden flex" dir="rtl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
              onClick={onCloseMobile}
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative z-10 w-80 max-w-[88vw] h-full border-l-4 shadow-2xl flex flex-col"
              style={{
                backgroundColor: lightTheme.card,
                borderColor: themeAccent
              }}
            >
              {renderSidebarBody(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
