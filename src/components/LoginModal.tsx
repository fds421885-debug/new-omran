import React, { useState } from 'react';
import {
  BookOpen,
  Lock,
  User,
  ArrowRight,
  Sparkles,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  X
} from 'lucide-react';
import { Student, UserRole, AppSettings, TeacherAccount, getThreePartNameValidation, QuranComplex, Halaqah, ComplexThemeConfig } from '../types';
import { GoogleWorkspaceService, UnregisteredGoogleAccountError, normalizeArabicText } from '../lib/googleWorkspace';
import { OmranDataService } from '../lib/firebase';
import { verifyPassword, hashPassword } from '../utils/security';
import { FirebaseAuthService } from '../lib/firebaseAuthService';
import { resolveLightTheme } from '../lib/themeUtils';

interface LoginModalProps {
  onLoginSuccess: (user: { username: string; role: UserRole; studentId?: string; teacherId?: string; complexId?: string }) => void;
  onRegisterStudent: (newStudent: Partial<Student>) => Promise<boolean>;
  students: Student[];
  teachers?: TeacherAccount[];
  complexes?: QuranComplex[];
  halaqahs?: Halaqah[];
  settings: AppSettings;
  activeComplex?: QuranComplex | null;
  theme?: ComplexThemeConfig | null;
  onBackToLanding?: () => void;
  onOpenPrivacyPolicy?: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  onLoginSuccess,
  onRegisterStudent,
  students,
  teachers = [],
  complexes = [],
  settings,
  activeComplex,
  theme,
  onBackToLanding,
  onOpenPrivacyPolicy
}) => {
  const lightTheme = resolveLightTheme(
    theme || activeComplex?.theme || settings?.theme || complexes.find(c => c?.theme?.isCustomized)?.theme || complexes[0]?.theme
  );
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [regName, setRegName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAge, setRegAge] = useState<number>(12);
  const [regParentName, setRegParentName] = useState('');
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [showUnregisteredModal, setShowUnregisteredModal] = useState(false);
  const [unregisteredEmail, setUnregisteredEmail] = useState('');

  const handleGoogleUnifiedLogin = async () => {
    setGoogleError('');
    setLoginError('');
    setIsGoogleSigningIn(true);
    try {
      const res = await GoogleWorkspaceService.signInUniversalWithGoogle(students, teachers);
      if (res.userType === 'teacher' && res.teacher) {
        onLoginSuccess({
          username: res.teacher.name || res.teacher.username,
          role: 'admin',
          teacherId: res.teacher.id
        });
      } else if (res.student) {
        onLoginSuccess({
          username: res.student.name,
          role: 'student',
          studentId: res.student.id
        });
      } else {
        onLoginSuccess({
          username: res.username,
          role: res.role || 'student'
        });
      }
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      if (err instanceof UnregisteredGoogleAccountError || err?.isUnregistered || errMsg.includes('غير مسجل')) {
        setUnregisteredEmail(err?.email || '');
        setShowUnregisteredModal(true);
      } else if (err?.isPopupClosed || errMsg.includes('popup-closed')) {
        setGoogleError('تم إغلاق نافذة تسجيل الدخول من Google قبل استكمال التفويض. يرجى الضغط مرة أخرى والموافقة.');
      } else if (err?.isPopupBlocked || errMsg.includes('popup-blocked')) {
        setGoogleError('المتصفح حظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة لموقع المنصة.');
      } else {
        setGoogleError(errMsg || 'تعذر تسجيل الدخول بحساب Google. يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setLoginError('يرجى كتابة اسم المستخدم وكلمة المرور');
      return;
    }

    setIsSubmitting(true);
    try {
      const normUser = normalizeArabicText(cleanUser);
      const cleanPhoneDigits = cleanUser.replace(/\D/g, '');

      const isExplicitAdmin =
        normUser === 'admin' ||
        normUser === 'developer' ||
        normUser === 'montaser' ||
        cleanUser === 'المشرف العام' ||
        cleanUser === 'م. محمد منتصر' ||
        normUser.includes('منتصر');

      if (isExplicitAdmin) {
        const devTeacher = teachers.find(t => t.role === 'developer' || t.id === 'teacher-1') || {
          id: 'teacher-1',
          name: 'م. محمد منتصر',
          username: 'admin',
          password: '',
          role: 'developer' as const
        };

        const isPassCorrect = await verifyPassword(cleanPass, devTeacher.password);
        if (isPassCorrect) {
          FirebaseAuthService.upgradeAndSignIn({
            username: 'admin',
            plainPassword: cleanPass,
            role: 'admin',
            displayName: devTeacher.name || 'م. محمد منتصر',
            teacherId: devTeacher.id
          }).catch(() => {});

          onLoginSuccess({
            username: devTeacher.name || 'م. محمد منتصر',
            role: 'admin',
            teacherId: devTeacher.id
          });
          return;
        } else {
          setLoginError('كلمة المرور غير صحيحة، يرجى التأكد من كلمة المرور الخاصة بحسابك.');
          return;
        }
      }

      const candidateTeacher = teachers.find(t => {
        const tNormUser = normalizeArabicText(t.username || '');
        const tNormName = normalizeArabicText(t.name || '');
        const tPhone = (t.phone || '').replace(/\D/g, '');

        return (
          tNormUser === normUser ||
          tNormName === normUser ||
          (t.username || '').trim().toLowerCase() === cleanUser.toLowerCase() ||
          (t.name || '').trim().toLowerCase() === cleanUser.toLowerCase() ||
          (cleanPhoneDigits.length >= 7 && tPhone === cleanPhoneDigits)
        );
      });

      let hasCandidateInPrimary = false;

      if (candidateTeacher) {
        hasCandidateInPrimary = true;
        const isTeacherPassValid = await verifyPassword(cleanPass, candidateTeacher.password);
        if (isTeacherPassValid) {
          FirebaseAuthService.upgradeAndSignIn({
            username: candidateTeacher.username || candidateTeacher.name,
            plainPassword: cleanPass,
            role: 'admin',
            displayName: candidateTeacher.name,
            teacherId: candidateTeacher.id,
            complexId: candidateTeacher.complexId
          }).catch(() => {});

          onLoginSuccess({
            username: candidateTeacher.name || candidateTeacher.username,
            role: 'admin',
            teacherId: candidateTeacher.id,
            complexId: candidateTeacher.complexId
          });
          return;
        }
      }

      const candidateStudent = students.find(s => {
        const sNormName = normalizeArabicText(s.name || '');
        const sId = (s.id || '').trim().toLowerCase();
        const sPhone = (s.phone || '').replace(/\D/g, '');
        const sParentPhones = (s.parentPhones || []).map(p => (p || '').replace(/\D/g, ''));

        const isExactName = sNormName === normUser;
        const isPartialName = normUser.length >= 6 && sNormName.includes(normUser);
        const isReversePartial = sNormName.length >= 6 && normUser.includes(sNormName);
        const isIdMatch = sId === cleanUser.toLowerCase();
        const isPhoneMatch = cleanPhoneDigits.length >= 7 && (sPhone === cleanPhoneDigits || sParentPhones.includes(cleanPhoneDigits));

        return isExactName || isPartialName || isReversePartial || isIdMatch || isPhoneMatch;
      });

      if (candidateStudent) {
        hasCandidateInPrimary = true;
        const isStudentPassValid = await verifyPassword(cleanPass, candidateStudent.password);
        if (isStudentPassValid) {
          FirebaseAuthService.upgradeAndSignIn({
            username: candidateStudent.name,
            plainPassword: cleanPass,
            role: 'student',
            displayName: candidateStudent.name,
            studentId: candidateStudent.id,
            complexId: candidateStudent.complexId
          }).catch(() => {});

          onLoginSuccess({
            username: candidateStudent.name,
            role: 'student',
            studentId: candidateStudent.id,
            complexId: candidateStudent.complexId
          });
          return;
        }
      }

      let customComplexes = complexes.filter(c => c.databaseConfig?.isCustom && c.databaseConfig?.projectId);
      if (customComplexes.length === 0) {
        try {
          const cloudComplexes = await OmranDataService.loadComplexes();
          customComplexes = cloudComplexes.filter(c => c.databaseConfig?.isCustom && c.databaseConfig?.projectId);
        } catch {}
      }

      if (customComplexes.length > 0) {
        try {
          const result = await OmranDataService.authenticateUserAcrossDatabases(cleanUser, cleanPass, customComplexes);
          if (result) {
            FirebaseAuthService.upgradeAndSignIn({
              username: result.user.username,
              plainPassword: cleanPass,
              role: result.user.role,
              displayName: result.user.username,
              studentId: result.user.studentId,
              teacherId: result.user.teacherId,
              complexId: result.targetComplex.id
            }).catch(() => {});

            onLoginSuccess({
              ...result.user,
              complexId: result.targetComplex.id
            });
            return;
          }
        } catch (crossAuthErr) {
          console.warn('[LoginModal] Cross-database login check notice:', crossAuthErr);
        }
      }

      if (hasCandidateInPrimary) {
        setLoginError('كلمة المرور غير صحيحة، يرجى التأكد من كلمة المرور الخاصة بحسابك.');
      } else {
        setLoginError('أنت لا تمتلك حساباً مسجلاً في المنظومة! يرجى إنشاء حساب جديد أو التواصل مع المعلم/المشرف العام.');
      }
    } catch {
      setLoginError('حدث خطأ أثناء تسجيل الدخول. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');

    if (!settings.allowStudentRegistration) {
      setRegError('عذراً، تم إغلاق التسجيل الذاتي للطلاب من قبل المشرف حالياً.');
      return;
    }

    if (!regName.trim() || !regPassword.trim() || !regPhone.trim()) {
      setRegError('يرجى ملء جميع الحقول الإلزامية.');
      return;
    }

    const nameVal = getThreePartNameValidation(regName, 'طالب');
    if (!nameVal.isValid) {
      setRegError(nameVal.message || 'الاسم الثلاثي للطالب إلزامي.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setRegError('كلمة المرور وتأكيدها غير متطابقين.');
      return;
    }

    const normRegName = regName.trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

    const existsStudent = students.some(s => {
      const sName = (s.name || '').trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
      return sName === normRegName;
    });
    if (existsStudent) {
      setRegError(`عذراً، هذا الاسم (${regName.trim()}) مسجل مسبقاً في المنظومة! يرجى كتابة الاسم الرباعي لتجنب التطابق.`);
      return;
    }

    const existsTeacher = teachers.some(t => {
      const tName = (t.name || '').trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
      return tName === normRegName;
    });
    if (existsTeacher || normRegName.includes('منتصر') || normRegName === 'admin' || normRegName === 'developer') {
      setRegError('عذراً، هذا الاسم مسجل مسبقاً كمعلم أو مشرف في المنظومة! يرجى كتابة الاسم الرباعي.');
      return;
    }

    setIsSubmitting(true);
    try {
      const secureHashedPassword = await hashPassword(regPassword.trim());
      const ok = await onRegisterStudent({
        name: regName.trim(),
        password: secureHashedPassword,
        phone: regPhone.trim(),
        age: regAge,
        parentName: regParentName.trim() || `ولي أمر ${regName.trim()}`,
        parentPhones: [regPhone.trim()],
        level: 'متوسط',
        currentSurah: 78,
        currentSurahName: 'النبأ',
        currentAyah: 1,
        dailyNewTarget: 'نصف وجه',
        dailyReviewTarget: 'سورة قصيرة'
      });

      if (ok) {
        FirebaseAuthService.upgradeAndSignIn({
          username: regName.trim(),
          plainPassword: regPassword.trim(),
          role: 'student',
          displayName: regName.trim()
        }).catch(() => {});

        setRegSuccess('تم إنشاء حسابك بنجاح! جاري تسجيل الدخول...');
        setTimeout(() => {
          onLoginSuccess({
            username: regName.trim(),
            role: 'student'
          });
        }, 1200);
      }
    } catch (err: any) {
      setRegError(err.message || 'حدث خطأ أثناء التسجيل.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col items-center justify-center px-3 py-6 sm:p-4 relative z-10">
      {/* Unregistered Google Account Modal */}
      {showUnregisteredModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto border-2 border-b-4 rounded-3xl p-5 sm:p-6 shadow-xl text-right relative my-auto"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
          >
            <button
              type="button"
              onClick={() => setShowUnregisteredModal(false)}
              className="absolute top-4 left-4 p-2 rounded-xl transition-colors cursor-pointer opacity-75 hover:opacity-100"
              style={{ color: lightTheme.subtext }}
              title="إغلاق التنبيه"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div
                className="w-12 h-12 rounded-2xl border-2 flex items-center justify-center shrink-0"
                style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accent }}
              >
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black font-heading" style={{ color: lightTheme.text }}>تنبيه تسجيل الدخول</h3>
                <p className="text-xs" style={{ color: lightTheme.subtext }}>فحص الحساب المعتمد في المنظومة</p>
              </div>
            </div>

            <div
              className="p-4 rounded-2xl border text-sm leading-relaxed mb-5"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
            >
              <p className="font-black mb-1" style={{ color: lightTheme.accentInk }}>أنت غير مسجل في المنظومة.</p>
              <p className="text-xs" style={{ color: lightTheme.subtext }}>
                الرجاء تسجيل حساب جديد كطالب أولاً، أو التواصل مع المعلم / المشرف العام لربط حسابك.
              </p>
              {unregisteredEmail && (
                <div className="mt-2.5 pt-2 border-t text-[11px] font-mono font-bold" style={{ borderColor: lightTheme.border, color: lightTheme.accentInk }}>
                  البريد الإلكتروني: {unregisteredEmail}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowUnregisteredModal(false);
                  setActiveTab('register');
                }}
                className="w-full sm:flex-1 py-3 px-4 rounded-2xl font-black text-xs sm:text-sm border-2 border-b-4 active:translate-y-[1px] transition-all cursor-pointer text-center hover:brightness-105"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                إنشاء حساب طالب الآن
              </button>
              {onBackToLanding && (
                <button
                  type="button"
                  onClick={() => {
                    setShowUnregisteredModal(false);
                    onBackToLanding();
                  }}
                  className="w-full sm:flex-1 py-3 px-4 rounded-2xl border-2 border-b-4 text-xs sm:text-sm font-bold transition-all cursor-pointer text-center"
                  style={{
                    backgroundColor: lightTheme.card,
                    borderColor: lightTheme.border,
                    borderBottomColor: lightTheme.cardShadow,
                    color: lightTheme.text
                  }}
                >
                  الرجوع للواجهة الرئيسية
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top Back Bar */}
      {onBackToLanding && (
        <div className="w-full max-w-md mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 min-h-[42px] font-black transition-colors cursor-pointer border-2 border-b-4 px-3.5 py-2 rounded-2xl active:translate-y-[1px]"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow,
              color: lightTheme.text
            }}
          >
            <span>← الرجوع إلى الصفحة التعريفية</span>
          </button>
          {onOpenPrivacyPolicy && (
            <button
              type="button"
              onClick={onOpenPrivacyPolicy}
              className="font-bold cursor-pointer py-2 px-1"
              style={{ color: lightTheme.subtext }}
            >
              سياسة الخصوصية
            </button>
          )}
        </div>
      )}

      {/* Main Card */}
      <div
        className="w-full max-w-md border-2 border-b-4 rounded-3xl p-5 sm:p-8 shadow-sm"
        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
      >
        {/* Clean Brand Header */}
        <div className="text-center mb-6">
          {activeComplex?.logoUrl ? (
            <img
              src={activeComplex.logoUrl}
              alt={activeComplex.name}
              className="w-16 h-16 mx-auto rounded-2xl object-contain border-2 border-b-4 p-1.5 mb-3.5 shadow-sm"
              style={{
                backgroundColor: lightTheme.inputBg,
                borderColor: lightTheme.accentSoftBorder,
                borderBottomColor: lightTheme.accent
              }}
            />
          ) : (
            <div
              className="inline-flex items-center justify-center w-16 h-16 rounded-2xl border-2 border-b-4 mb-3.5 shadow-sm"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              <BookOpen className="w-8 h-8" />
            </div>
          )}
          <h2 className="text-2xl font-black font-heading" style={{ color: lightTheme.text }}>
            {activeComplex?.name || settings.complexName || 'منظومة عُمْرَان'}
          </h2>
          <p className="text-xs font-semibold mt-1" style={{ color: lightTheme.subtext }}>
            منظومة المتابعة الحية والتقييم المشترك للمعلمين والطلاب
          </p>
        </div>

        {/* Clean Tab Switcher */}
        <div
          className="flex p-1.5 rounded-2xl border-2 mb-6 gap-1.5"
          style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className="flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            style={
              activeTab === 'login'
                ? {
                    backgroundColor: lightTheme.accent,
                    color: lightTheme.accentText,
                    borderBottom: `4px solid ${lightTheme.accentShadow}`
                  }
                : { color: lightTheme.subtext }
            }
          >
            <Lock className="w-4 h-4" />
            <span>تسجيل الدخول</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className="flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            style={
              activeTab === 'register'
                ? {
                    backgroundColor: lightTheme.accent,
                    color: lightTheme.accentText,
                    borderBottom: `4px solid ${lightTheme.accentShadow}`
                  }
                : { color: lightTheme.subtext }
            }
          >
            <UserPlus className="w-4 h-4" />
            <span>إنشاء حساب طالب</span>
          </button>
        </div>

        {/* 1. Login Form */}
        {activeTab === 'login' && (
          <div className="space-y-4">
            <div>
              <button
                type="button"
                onClick={handleGoogleUnifiedLogin}
                disabled={isGoogleSigningIn}
                className="w-full py-3.5 px-4 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2.5 border-2 border-b-4 active:translate-y-[1px] transition-all cursor-pointer disabled:opacity-60 font-heading"
                style={{
                  backgroundColor: lightTheme.card,
                  borderColor: lightTheme.border,
                  borderBottomColor: lightTheme.cardShadow,
                  color: lightTheme.text
                }}
              >
                {isGoogleSigningIn ? (
                  <div className="flex items-center gap-2" style={{ color: lightTheme.subtext }}>
                    <div
                      className="w-4 h-4 border-2 rounded-full animate-spin"
                      style={{ borderColor: lightTheme.border, borderTopColor: lightTheme.accent }}
                    />
                    <span>جاري تسجيل الدخول السريع بحساب Google...</span>
                  </div>
                ) : (
                  <>
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>تسجيل الدخول السريع بحساب Google</span>
                  </>
                )}
              </button>
              <p className="text-[11px] text-center mt-2 flex items-center justify-center gap-1.5 font-medium" style={{ color: lightTheme.subtext }}>
                <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: lightTheme.accent }} />
                <span>دخول فوري للمعلمين والمشرفين والطلاب بحساباتهم المربوطة.</span>
              </p>

              {googleError && (
                <div className="mt-2.5 p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs flex items-center gap-2 leading-relaxed">
                  <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span>{googleError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 my-2">
              <div className="h-px flex-1" style={{ backgroundColor: lightTheme.border }} />
              <span className="text-xs font-bold" style={{ color: lightTheme.subtext }}>أو الدخول اليدوي</span>
              <div className="h-px flex-1" style={{ backgroundColor: lightTheme.border }} />
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {loginError && (
                <div className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-black mb-1.5 text-right" style={{ color: lightTheme.text }}>
                  اسم المستخدم / اسم الطالب
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="اكتب اسمك هنا..."
                    className="w-full border-2 focus:border-[var(--omran-accent)] rounded-2xl py-2.5 px-3.5 pr-10 text-sm outline-none transition-all"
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
                <label className="block text-xs font-black mb-1.5 text-right" style={{ color: lightTheme.text }}>
                  كلمة المرور
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border-2 focus:border-[var(--omran-accent)] rounded-2xl py-2.5 px-3.5 pr-10 text-sm outline-none transition-all"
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-3 px-4 rounded-2xl font-black text-sm border-2 border-b-4 active:translate-y-[1px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm disabled:opacity-70 hover:brightness-105"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جارٍ التحقق وتأكيد البيانات...</span>
                  </>
                ) : (
                  <>
                    <span>دخول إلى المنصة</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* 2. Register Form */}
        {activeTab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            {!settings.allowStudentRegistration && (
              <div className="p-3 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>التسجيل الذاتي مغلق حالياً من قبل المشرف. يرجى التواصل مع المعلم لإضافتك.</span>
              </div>
            )}

            {regError && (
              <div className="p-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{regError}</span>
              </div>
            )}

            {regSuccess && (
              <div className="p-3 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0] text-[#15803D] text-xs flex items-center gap-2 font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
                <span>{regSuccess}</span>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-black text-right" style={{ color: lightTheme.text }}>
                  اسم الطالب الثلاثي <span className="text-[#DC2626]">*</span>
                </label>
                {regName.trim().length > 0 && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-lg font-black flex items-center gap-1 ${
                      getThreePartNameValidation(regName, 'طالب').isValid
                        ? 'bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]'
                        : ''
                    }`}
                    style={
                      !getThreePartNameValidation(regName, 'طالب').isValid
                        ? {
                            backgroundColor: lightTheme.accentSoft,
                            color: lightTheme.accentInk,
                            border: `1px solid ${lightTheme.accentSoftBorder}`
                          }
                        : undefined
                    }
                  >
                    {getThreePartNameValidation(regName, 'طالب').isValid ? 'ثلاثي معتمد' : 'يلزم 3 أسماء'}
                  </span>
                )}
              </div>
              <input
                type="text"
                required
                disabled={!settings.allowStudentRegistration || isSubmitting}
                value={regName}
                onChange={e => setRegName(e.target.value)}
                placeholder="مثال: يوسف خالد المنصور"
                className="w-full border-2 focus:border-[var(--omran-accent)] rounded-2xl py-2 px-3 text-sm outline-none"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
                dir="rtl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-black mb-1 text-right" style={{ color: lightTheme.text }}>
                  كلمة المرور <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="password"
                  required
                  disabled={!settings.allowStudentRegistration || isSubmitting}
                  value={regPassword}
                  onChange={e => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[42px] border-2 focus:border-[var(--omran-accent)] rounded-2xl py-2 px-3 text-sm outline-none"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                  dir="rtl"
                />
              </div>
              <div>
                <label className="block text-xs font-black mb-1 text-right" style={{ color: lightTheme.text }}>
                  تأكيد كلمة المرور <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="password"
                  required
                  disabled={!settings.allowStudentRegistration || isSubmitting}
                  value={regConfirmPassword}
                  onChange={e => setRegConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[42px] border-2 focus:border-[var(--omran-accent)] rounded-2xl py-2 px-3 text-sm outline-none"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                  dir="rtl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2">
              <div className="min-[380px]:col-span-2">
                <label className="block text-xs font-black mb-1 text-right" style={{ color: lightTheme.text }}>
                  رقم هاتف الطالب / واتساب <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  type="tel"
                  required
                  disabled={!settings.allowStudentRegistration || isSubmitting}
                  value={regPhone}
                  onChange={e => setRegPhone(e.target.value)}
                  placeholder="05xxxxxxxx"
                  className="w-full border-2 focus:border-[var(--omran-accent)] rounded-2xl py-2 px-3 text-sm outline-none"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-xs font-black mb-1 text-right" style={{ color: lightTheme.text }}>العمر</label>
                <input
                  type="number"
                  min={5}
                  max={30}
                  disabled={!settings.allowStudentRegistration || isSubmitting}
                  value={regAge}
                  onChange={e => setRegAge(Number(e.target.value))}
                  className="w-full border-2 focus:border-[var(--omran-accent)] rounded-2xl py-2 px-3 text-sm outline-none"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black mb-1 text-right" style={{ color: lightTheme.text }}>اسم ولي الأمر</label>
              <input
                type="text"
                disabled={!settings.allowStudentRegistration || isSubmitting}
                value={regParentName}
                onChange={e => setRegParentName(e.target.value)}
                placeholder="اسم الوالد / ولي الأمر"
                className="w-full border-2 focus:border-[var(--omran-accent)] rounded-2xl py-2 px-3 text-sm outline-none"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
                dir="rtl"
              />
            </div>

            <button
              type="submit"
              disabled={!settings.allowStudentRegistration || isSubmitting}
              className="w-full mt-3 py-3 px-4 rounded-2xl disabled:opacity-50 disabled:cursor-not-allowed font-black text-sm border-2 border-b-4 active:translate-y-[1px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm hover:brightness-105"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              {isSubmitting ? (
                <span>جاري الحفظ والتسجيل...</span>
              ) : (
                <>
                  <span>سجل كطالب في الحلقة</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>

      {/* Privacy Policy Footer */}
      <div className="mt-4 text-center text-xs font-semibold" style={{ color: lightTheme.subtext }}>
        <span>تلتزم منظومة عُمْرَان بحماية البيانات و</span>
        <button
          type="button"
          onClick={onOpenPrivacyPolicy}
          className="font-black cursor-pointer mr-1 underline"
          style={{ color: lightTheme.accentInk }}
        >
          سياسة الخصوصية الرسمية
        </button>
      </div>
    </div>
  );
};
