import React, { useState, useEffect } from 'react';
import {
  Users,
  UserCheck,
  Shield,
  ShieldCheck,
  Key,
  KeyRound,
  Copy,
  Check,
  Plus,
  Edit2,
  Trash2,
  Search,
  ExternalLink,
  Phone,
  RefreshCw,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Building2,
  Sparkles,
  Loader2,
  Crown,
  GraduationCap
} from 'lucide-react';
import {
  TeacherAccount,
  Student,
  Halaqah,
  QuranComplex,
  AppSettings,
  getThreePartNameValidation,
  getFourPartNameValidation,
  isTeacherDeveloper,
  getTeacherSixDigitCode,
  getTeacherAllComplexes,
  normalizeArabicText,
  normalizeTeacherText
} from '../../types';
import { GoogleWorkspaceService } from '../../lib/googleWorkspace';
import { OmranDataService, requestCloudSyncRefresh } from '../../lib/firebase';
import { triggerComplexThemePulse } from '../../utils/highlightHelper';
import { RANK_HIERARCHY, resolveTeacherRank, PlatformRankId } from '../../lib/rankUtils';
import { resolveLightTheme } from '../../lib/themeUtils';

interface AccountsTabProps {
  teachers: TeacherAccount[];
  students: Student[];
  halaqahs: Halaqah[];
  complexes?: QuranComplex[];
  activeComplex?: QuranComplex | null;
  settings?: AppSettings;
  isDeveloper?: boolean;
  onSaveTeacher: (teacher: TeacherAccount) => Promise<void>;
  onDeleteTeacher: (teacherId: string) => Promise<void>;
  onUpdateStudent: (student: Student) => Promise<void>;
  onDeleteStudent?: (studentId: string) => Promise<void>;
  onSaveHalaqah?: (halaqah: Halaqah) => Promise<void>;
  onSaveComplex?: (complex: QuranComplex) => Promise<void>;
  initialSubTab?: 'teachers' | 'students';
  initialSearchQuery?: string;
  initialStudentToDeleteId?: string;
}

export const AccountsTab: React.FC<AccountsTabProps> = ({
  teachers = [],
  students = [],
  halaqahs = [],
  complexes = [],
  activeComplex = null,
  settings,
  isDeveloper = false,
  onSaveTeacher,
  onDeleteTeacher,
  onUpdateStudent,
  onDeleteStudent,
  onSaveHalaqah,
  onSaveComplex,
  initialSubTab,
  initialSearchQuery,
  initialStudentToDeleteId
}) => {
  const lightTheme = resolveLightTheme(activeComplex?.theme || settings?.theme);
  const [activeSubTab, setActiveSubTab] = useState<'teachers' | 'students'>(initialSubTab || 'teachers');
  const [rankFilter, setRankFilter] = useState<'all' | 'developer' | 'supervisor' | 'teacher'>('all');
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery || '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Sync initial props
  useEffect(() => {
    if (initialSubTab) setActiveSubTab(initialSubTab);
    if (initialSearchQuery !== undefined) setSearchQuery(initialSearchQuery);
  }, [initialSubTab, initialSearchQuery]);

  // Teacher modal / edit state
  const [isEditingTeacher, setIsEditingTeacher] = useState(false);
  const [editingTeacherData, setEditingTeacherData] = useState<Partial<TeacherAccount> | null>(null);
  const [isNewTeacher, setIsNewTeacher] = useState(false);
  const [addMode, setAddMode] = useState<'new' | 'code'>('new');
  const [searchTeacherCode, setSearchTeacherCode] = useState('');
  const [foundTeacherByCode, setFoundTeacherByCode] = useState<TeacherAccount | null>(null);
  const [codeSearchError, setCodeSearchError] = useState('');
  const [selectedHalaqahIds, setSelectedHalaqahIds] = useState<string[]>([]);
  const [selectedComplexIds, setSelectedComplexIds] = useState<string[]>([]);
  const [primaryComplexId, setPrimaryComplexId] = useState<string>('');
  const [teacherToDelete, setTeacherToDelete] = useState<TeacherAccount | null>(null);

  // Student password edit modal state
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [newStudentPassword, setNewStudentPassword] = useState('');
  const [newStudentPhone, setNewStudentPhone] = useState('');
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [isDeletingStudent, setIsDeletingStudent] = useState(false);

  // Auto-select student for deletion if initialStudentToDeleteId is provided
  useEffect(() => {
    if (initialStudentToDeleteId && students.length > 0) {
      const match = students.find(s => s.id === initialStudentToDeleteId);
      if (match) {
        setActiveSubTab('students');
        setStudentToDelete(match);
      }
      setTimeout(() => {
        triggerComplexThemePulse(initialStudentToDeleteId);
      }, 350);
    }
  }, [initialStudentToDeleteId, students]);

  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [linkingTeacherId, setLinkingTeacherId] = useState<string | null>(null);
  const [unlinkingStudentId, setUnlinkingStudentId] = useState<string | null>(null);

  // Lock background scrolling when any modal is open
  useEffect(() => {
    const isAnyModalOpen = isEditingTeacher || editingStudent !== null || teacherToDelete !== null || studentToDelete !== null;
    if (isAnyModalOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isEditingTeacher, editingStudent, teacherToDelete, studentToDelete]);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const getOrigin = () => {
    const cleanPath = (window.location.pathname || '/')
      .replace(/\/(login|privacy)\/?$/i, '/')
      .replace(/\/+$/, '');
    return `${window.location.origin}${cleanPath}/`;
  };

  // -------------------------------------------------------------
  // TEACHER HANDLERS
  // -------------------------------------------------------------
  const handleOpenAddTeacher = () => {
    setIsNewTeacher(true);
    setAddMode('new');
    setSearchTeacherCode('');
    setFoundTeacherByCode(null);
    setCodeSearchError('');
    const firstComplex = complexes.length > 0 ? complexes[0] : null;
    const firstComplexId = firstComplex ? firstComplex.id : '';
    setPrimaryComplexId(firstComplexId);
    setSelectedComplexIds(firstComplexId ? [firstComplexId] : []);
    setEditingTeacherData({
      id: `teacher-${Date.now()}`,
      name: '',
      username: '',
      password: '123',
      phone: '',
      title: 'معلم حلقة ومحفظ',
      role: 'teacher',
      isPrimary: false,
      complexId: firstComplexId,
      complexName: firstComplex?.name || '',
      complexIds: firstComplexId ? [firstComplexId] : [],
      complexNames: firstComplex ? [firstComplex.name] : [],
      halaqahIds: halaqahs.length > 0 ? [halaqahs[0].id] : [],
      createdAt: new Date().toISOString()
    });
    setSelectedHalaqahIds(halaqahs.length > 0 ? [halaqahs[0].id] : []);
    setIsEditingTeacher(true);
    setStatusMsg(null);
  };

  const [isSearchingCode, setIsSearchingCode] = useState(false);

  const handleSearchTeacherByCode = async (codeToSearch?: string) => {
    const rawCode = (codeToSearch !== undefined ? codeToSearch : searchTeacherCode).trim();
    if (!rawCode) {
      setCodeSearchError('يرجى كتابة الرمز الفريد للمعلم المكون من 6 أرقام.');
      setFoundTeacherByCode(null);
      return;
    }
    const cleanDigits = rawCode.replace(/\D/g, '');
    if (cleanDigits.length !== 6) {
      setCodeSearchError('يجب أن يتكون الرمز الفريد من 6 أرقام بالضبط (مثال: 749201).');
      setFoundTeacherByCode(null);
      return;
    }

    try {
      setIsSearchingCode(true);
      setCodeSearchError('');

      // 1. Search in-memory teachers array
      let matched = teachers.find(t => {
        const c = (t.teacherCode || getTeacherSixDigitCode(t)).trim();
        return c === cleanDigits;
      });

      // 2. If not found in current props, query Firestore cloud database
      if (!matched) {
        matched = (await OmranDataService.findTeacherByCode(cleanDigits)) || undefined;
      }

      if (matched) {
        setFoundTeacherByCode(matched);
        setCodeSearchError('');
        // Pre-select first halaqah if none selected
        if (selectedHalaqahIds.length === 0 && halaqahs.length > 0) {
          setSelectedHalaqahIds([halaqahs[0].id]);
        }
      } else {
        setFoundTeacherByCode(null);
        setCodeSearchError(`لم يتم العثور على أي معلم مسجل بالرمز (${cleanDigits}). تأكد من صحة الرمز واطلب من المعلم نسخه من نافذة تعديل حسابه.`);
      }
    } catch (err: any) {
      setCodeSearchError('حدث خطأ أثناء التحقق من الرمز: ' + (err?.message || 'خطأ غير معروف'));
    } finally {
      setIsSearchingCode(false);
    }
  };

  const handleAttachTeacherByCode = async () => {
    if (!foundTeacherByCode) return;
    try {
      setIsSubmitting(true);
      const targetComplex = complexes.find(c => c.id === primaryComplexId) || complexes[0];
      const targetComplexId = targetComplex ? targetComplex.id : '';
      const targetComplexName = targetComplex ? targetComplex.name : 'المجمع';

      // Merge complexIds
      const existingCIds = foundTeacherByCode.complexIds || (foundTeacherByCode.complexId ? [foundTeacherByCode.complexId] : []);
      const updatedComplexIds = Array.from(new Set([...existingCIds, ...(targetComplexId ? [targetComplexId] : [])]));
      const updatedComplexNames = complexes.filter(c => updatedComplexIds.includes(c.id)).map(c => c.name);

      // Merge halaqahIds
      const existingHIds = foundTeacherByCode.halaqahIds || (foundTeacherByCode.halaqahId ? [foundTeacherByCode.halaqahId] : []);
      const updatedHalaqahIds = Array.from(new Set([...existingHIds, ...selectedHalaqahIds]));
      const updatedHalaqahNames = halaqahs.filter(h => updatedHalaqahIds.includes(h.id)).map(h => h.name);

      const updatedTeacher: TeacherAccount = {
        ...foundTeacherByCode,
        complexId: targetComplexId || foundTeacherByCode.complexId,
        complexName: targetComplexName || foundTeacherByCode.complexName,
        complexIds: updatedComplexIds,
        complexNames: updatedComplexNames,
        halaqahId: selectedHalaqahIds[0] || foundTeacherByCode.halaqahId,
        halaqahName: halaqahs.find(h => h.id === selectedHalaqahIds[0])?.name || foundTeacherByCode.halaqahName,
        halaqahIds: updatedHalaqahIds,
        halaqahNames: updatedHalaqahNames
      };

      await onSaveTeacher(updatedTeacher);

      // Link selected halaqahs to this teacher
      if (onSaveHalaqah) {
        for (const hId of selectedHalaqahIds) {
          const matchH = halaqahs.find(h => h.id === hId);
          if (matchH) {
            const updatedH: Halaqah = {
              ...matchH,
              primaryTeacherId: foundTeacherByCode.id,
              primaryTeacherName: foundTeacherByCode.name,
              complexId: matchH.complexId || targetComplexId,
              complexName: matchH.complexName || targetComplexName
            };
            await onSaveHalaqah(updatedH).catch(() => {});
          }
        }
      }

      setStatusMsg({
        type: 'success',
        text: `تم إلحاق المعلم (${foundTeacherByCode.name}) بالمجمع والحلقات المحددة بنجاح!`
      });
      setIsEditingTeacher(false);
      setEditingTeacherData(null);
      setFoundTeacherByCode(null);
      setSearchTeacherCode('');
    } catch (err: any) {
      setCodeSearchError(err?.message || 'حدث خطأ أثناء إلحاق المعلم.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEditTeacher = (t: TeacherAccount) => {
    if (!isDeveloper && isTeacherDeveloper(t)) {
      setStatusMsg({ type: 'error', text: 'عذراً، لا يمكن تعديل حساب مبرمج ومطور المنظومة.' });
      return;
    }
    setIsNewTeacher(false);
    setAddMode('new');
    setEditingTeacherData({ ...t });
    const hIds = t.halaqahIds || (t.halaqahId ? [t.halaqahId] : []);
    setSelectedHalaqahIds(hIds);

    const cIds = t.complexIds && t.complexIds.length > 0
      ? t.complexIds
      : (t.complexId ? [t.complexId] : (complexes[0] ? [complexes[0].id] : []));
    setSelectedComplexIds(cIds);
    setPrimaryComplexId(t.complexId || cIds[0] || (complexes[0] ? complexes[0].id : ''));

    setIsEditingTeacher(true);
    setStatusMsg(null);
  };

  const handleToggleHalaqah = (hId: string, hComplexId?: string) => {
    setSelectedHalaqahIds(prev => {
      const exists = prev.includes(hId);
      const next = exists ? prev.filter(id => id !== hId) : [...prev, hId];
      return next;
    });

    // Auto-link parent complex if halaqah is checked
    if (hComplexId) {
      setSelectedComplexIds(prev => prev.includes(hComplexId) ? prev : [...prev, hComplexId]);
    }
  };

  const handleToggleComplexSelection = (compCatId: string) => {
    setSelectedComplexIds(prev => {
      if (prev.includes(compCatId)) {
        if (prev.length <= 1) return prev;
        return prev.filter(id => id !== compCatId);
      } else {
        return [...prev, compCatId];
      }
    });
  };

  const handleSaveTeacherForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeacherData || !editingTeacherData.name?.trim() || !editingTeacherData.username?.trim()) {
      setStatusMsg({ type: 'error', text: 'يرجى إدخال اسم المعلم واسم المستخدم للدخول.' });
      return;
    }

    const isSuper = editingTeacherData.role === 'supervisor';
    const isDev = editingTeacherData.role === 'developer';
    const roleLabel: 'مشرف' | 'معلم' = (isDev || isSuper) ? 'مشرف' : 'معلم';
    const nameVal = getThreePartNameValidation(editingTeacherData.name, roleLabel);
    if (!nameVal.isValid) {
      setStatusMsg({ type: 'error', text: nameVal.message || 'الاسم الثلاثي إلزامي.' });
      return;
    }

    // Check duplicate username if adding new
    if (isNewTeacher) {
      const targetUser = (editingTeacherData.username || '').trim().toLowerCase();
      const exists = (teachers || []).some(
        t => (t.username || '').trim().toLowerCase() === targetUser
      );
      if (exists) {
        setStatusMsg({ type: 'error', text: 'اسم المستخدم مسجل لمعلم آخر بالفعل. يرجى اختيار اسم مستخدم مختلف.' });
        return;
      }
    }

    try {
      setIsSubmitting(true);
      const resolvedHalaqahNames = halaqahs
        .filter(h => selectedHalaqahIds.includes(h.id))
        .map(h => h.name);

      // Determine all selected complex IDs based on selected halaqahs AND explicitly selected complexes
      const complexesFromHalaqahs = halaqahs
        .filter(h => selectedHalaqahIds.includes(h.id) && h.complexId)
        .map(h => h.complexId!);

      const allCIds = Array.from(new Set([
        ...selectedComplexIds,
        ...complexesFromHalaqahs,
        ...(primaryComplexId ? [primaryComplexId] : [])
      ]));

      const targetPrimaryComplex = complexes.find(c => c.id === primaryComplexId) || complexes.find(c => allCIds.includes(c.id)) || complexes[0];
      const resolvedComplexNames = complexes.filter(c => allCIds.includes(c.id)).map(c => c.name);

      const teacherId = editingTeacherData.id || `teacher-${Date.now()}`;
      const teacherName = editingTeacherData.name.trim();

      const fullTeacher: TeacherAccount = {
        id: teacherId,
        name: teacherName,
        username: editingTeacherData.username.trim(),
        password: editingTeacherData.password?.trim() || '123',
        phone: editingTeacherData.phone?.trim() || '0500000000',
        title: editingTeacherData.title?.trim() || (isDev ? 'مشرف ومطور المنظومة' : (isSuper ? 'المعلم المشرف' : 'معلم حلقة ومحفظ')),
        role: editingTeacherData.role || 'teacher',
        isPrimary: isSuper || isDev,
        complexId: targetPrimaryComplex?.id,
        complexName: targetPrimaryComplex?.name,
        // Multi-complex assignment support:
        complexIds: allCIds,
        complexNames: resolvedComplexNames,
        halaqahId: selectedHalaqahIds[0] || '',
        halaqahName: resolvedHalaqahNames[0] || '',
        halaqahIds: selectedHalaqahIds,
        halaqahNames: resolvedHalaqahNames,
        teacherCode: editingTeacherData.teacherCode || getTeacherSixDigitCode(editingTeacherData as any),
        googleEmail: editingTeacherData.googleEmail,
        googleUid: editingTeacherData.googleUid,
        googleName: editingTeacherData.googleName,
        googlePhotoUrl: editingTeacherData.googlePhotoUrl,
        isGoogleLinked: editingTeacherData.isGoogleLinked ?? false,
        createdAt: editingTeacherData.createdAt || new Date().toISOString()
      };

      await onSaveTeacher(fullTeacher);

      // Update halaqah assignments and students bidirectionally
      try {
        const { OmranDataService } = await import('../../lib/firebase');
        const currentStudents = await OmranDataService.loadStudents();

        // 1. Link selected halaqahs to this teacher & bind all their students to target complex
        for (const hId of selectedHalaqahIds) {
          const matchH = halaqahs.find(h => h.id === hId);
          if (matchH) {
            const updatedH: Halaqah = {
              ...matchH,
              primaryTeacherId: teacherId,
              primaryTeacherName: teacherName,
              // Strictly PRESERVE halaqah's own complexId to prevent transferring halaqahs from other complexes!
              complexId: matchH.complexId || targetPrimaryComplex?.id,
              complexName: matchH.complexName || targetPrimaryComplex?.name,
              teacherIds: Array.from(new Set([...(matchH.teacherIds || []), teacherId])),
              teacherNames: Array.from(new Set([...(matchH.teacherNames || []), teacherName]))
            };
            if (onSaveHalaqah) {
              await onSaveHalaqah(updatedH).catch(() => {});
            } else {
              await OmranDataService.saveHalaqah(updatedH).catch(() => {});
            }

            // Sync and bind all students of this halaqah with the complex and halaqah
            const normHName = normalizeArabicText(matchH.name);
            const halStudents = currentStudents.filter(s => {
              // Strictly never touch or reassign students that already belong to a different complex!
              if (s.complexId && updatedH.complexId && s.complexId !== updatedH.complexId) {
                return false;
              }
              return (
                s.halaqahId === hId ||
                (!s.complexId && s.halaqahName && normalizeArabicText(s.halaqahName) === normHName)
              );
            });
            for (const st of halStudents) {
              if (st.complexId !== updatedH.complexId || st.halaqahId !== updatedH.id || st.halaqahName !== updatedH.name) {
                await OmranDataService.saveStudent({
                  ...st,
                  complexId: updatedH.complexId,
                  complexName: updatedH.complexName,
                  halaqahId: updatedH.id,
                  halaqahName: updatedH.name
                }).catch(() => {});
              }
            }
          }
        }

        // 2. Detach old halaqahs this teacher is no longer assigned to
        const normTName = normalizeArabicText(teacherName);
        for (const oldH of halaqahs) {
          const isOldTeacher =
            oldH.primaryTeacherId === teacherId ||
            (normTName && oldH.primaryTeacherName && normalizeArabicText(oldH.primaryTeacherName) === normTName);

          if (isOldTeacher && !selectedHalaqahIds.includes(oldH.id)) {
            const detachedH: Halaqah = {
              ...oldH,
              primaryTeacherId: undefined,
              primaryTeacherName: '',
              teacherIds: (oldH.teacherIds || []).filter(id => id !== teacherId),
              teacherNames: (oldH.teacherNames || []).filter(n => normalizeArabicText(n) !== normTName)
            };
            if (onSaveHalaqah) {
              await onSaveHalaqah(detachedH).catch(() => {});
            } else {
              await OmranDataService.saveHalaqah(detachedH).catch(() => {});
            }
          }
        }

        // 3. Supervisor Assignment / Cleanup: Connect supervisor to EVERY selected complex!
        if (isSuper) {
          const targetCIds = allCIds.length > 0 ? allCIds : (targetPrimaryComplex ? [targetPrimaryComplex.id] : []);
          for (const cId of targetCIds) {
            await OmranDataService.assignSupervisorToComplex(teacherId, cId);
          }
          // Clear supervisor assignment from complexes that were unselected
          for (const c of complexes) {
            if (c.supervisorTeacherId === teacherId && !targetCIds.includes(c.id)) {
              const clearedC: QuranComplex = {
                ...c,
                supervisorTeacherId: undefined,
                supervisorTeacherName: ''
              };
              if (onSaveComplex) {
                await onSaveComplex(clearedC).catch(() => {});
              } else {
                await OmranDataService.saveComplex(clearedC).catch(() => {});
              }
            }
          }
        } else if (!isSuper) {
          // If role is regular teacher, clear from any complex they might have supervised
          for (const c of complexes) {
            if (c.supervisorTeacherId === teacherId) {
              const clearedC: QuranComplex = {
                ...c,
                supervisorTeacherId: undefined,
                supervisorTeacherName: ''
              };
              if (onSaveComplex) {
                await onSaveComplex(clearedC).catch(() => {});
              } else {
                await OmranDataService.saveComplex(clearedC).catch(() => {});
              }
            }
          }
        }
      } catch (err) {
        console.warn('Halaqah & complex teacher sync note:', err);
      }

      setStatusMsg({
        type: 'success',
        text: `تم حفظ بيانات حساب ${fullTeacher.name} وربطه بالمجمعات والحلقات المحددة بنجاح!`
      });
      setIsEditingTeacher(false);
      setEditingTeacherData(null);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || 'حدث خطأ أثناء حفظ حساب المعلم.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLinkTeacherGoogle = async (teacher: TeacherAccount) => {
    setLinkingTeacherId(teacher.id);
    try {
      const updated = await GoogleWorkspaceService.linkTeacherGoogleAccount(teacher);
      await onSaveTeacher(updated);
      if (editingTeacherData && editingTeacherData.id === teacher.id) {
        setEditingTeacherData(updated);
      }
      setStatusMsg({
        type: 'success',
        text: `تم ربط حساب Google (${updated.googleEmail}) بالمعلم ${teacher.name} بنجاح!`
      });
    } catch (err: any) {
      console.warn('Link teacher Google error:', err);
      setStatusMsg({
        type: 'error',
        text: err?.message || 'تعذر ربط حساب Google بالمعلم. يرجى المحاولة مرة أخرى.'
      });
    } finally {
      setLinkingTeacherId(null);
    }
  };

  const handleUnlinkTeacherGoogle = async (teacher: TeacherAccount) => {
    setLinkingTeacherId(teacher.id);
    try {
      const updated = await GoogleWorkspaceService.unlinkTeacherGoogleAccount(teacher);
      await onSaveTeacher(updated);
      if (editingTeacherData && editingTeacherData.id === teacher.id) {
        setEditingTeacherData(updated);
      }
      setStatusMsg({
        type: 'success',
        text: `تم فصل حساب Google عن المعلم ${teacher.name} بنجاح!`
      });
    } catch (err: any) {
      console.warn('Unlink teacher Google error:', err);
      setStatusMsg({
        type: 'error',
        text: err?.message || 'تعذر فصل حساب Google.'
      });
    } finally {
      setLinkingTeacherId(null);
    }
  };

  const handleUpdateTeacherRole = async (
    teacher: TeacherAccount,
    newRole: 'developer' | 'supervisor' | 'teacher'
  ) => {
    try {
      const isDev = newRole === 'developer';
      const isSuper = newRole === 'supervisor';
      const targetComplex = complexes.find(c => c.id === teacher.complexId) || complexes[0];
      const updated: TeacherAccount = {
        ...teacher,
        role: newRole,
        isPrimary: isSuper || isDev,
        title: isDev ? 'مشرف ومطور المنظومة' : (isSuper ? 'معلم مشرف' : 'معلم حلقة ومحفظ'),
        // Non-developer is strictly bound to single designated complex
        complexId: targetComplex?.id,
        complexName: targetComplex?.name,
        complexIds: targetComplex ? [targetComplex.id] : [],
        complexNames: targetComplex ? [targetComplex.name] : []
      };
      await onSaveTeacher(updated);
      const roleLabel = isDev
        ? 'مبرمج ومطور المنظومة (كامل الصلاحيات والتنقل بين كافة المجمعات)'
        : (isSuper ? 'معلم مشرف (إشراف كامل على مجمعه القرآني وحلقاته فقط)' : 'معلم حلقة ومحفظ');
      setStatusMsg({
        type: 'success',
        text: `تمت ترقية/تعيين (${teacher.name}) بنجاح إلى: ${roleLabel}`
      });
    } catch (e: any) {
      setStatusMsg({ type: 'error', text: 'فشل تغيير الرتبة والصلاحية: ' + e?.message });
    }
  };

  const handleToggleSupervisorRole = async (teacher: TeacherAccount) => {
    const nextRole = teacher.role === 'supervisor' || teacher.isPrimary ? 'teacher' : 'supervisor';
    await handleUpdateTeacherRole(teacher, nextRole);
  };

  const handleConfirmDeleteTeacher = async () => {
    if (!teacherToDelete) return;
    try {
      setIsSubmitting(true);
      await onDeleteTeacher(teacherToDelete.id);
      setStatusMsg({
        type: 'success',
        text: `تم حذف حساب المعلم (${teacherToDelete.name}) بنجاح.`
      });
      setTeacherToDelete(null);
    } catch (e: any) {
      setStatusMsg({ type: 'error', text: 'فشل حذف الحساب: ' + e?.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  // -------------------------------------------------------------
  // STUDENT HANDLERS
  // -------------------------------------------------------------
  const handleOpenEditStudent = (s: Student) => {
    setEditingStudent(s);
    setNewStudentPassword(s.password || '123');
    setNewStudentPhone(s.phone || '');
    setStatusMsg(null);
  };

  const handleSaveStudentPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    try {
      setIsSubmitting(true);
      const updated: Student = {
        ...editingStudent,
        password: newStudentPassword.trim() || '123',
        phone: newStudentPhone.trim() || editingStudent.phone
      };
      await onUpdateStudent(updated);
      setStatusMsg({
        type: 'success',
        text: `تم تحديث بيانات دخول الطالب (${updated.name}) بنجاح!`
      });
      setEditingStudent(null);
    } catch (e: any) {
      setStatusMsg({ type: 'error', text: 'فشل تحديث بيانات الطالب: ' + e?.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnlinkStudentGoogle = async (student: Student) => {
    try {
      setUnlinkingStudentId(student.id);
      const updated = await GoogleWorkspaceService.unlinkStudentGoogleAccount(student);
      await onUpdateStudent(updated);
      if (editingStudent && editingStudent.id === student.id) {
        setEditingStudent(updated);
      }
      setStatusMsg({
        type: 'success',
        text: `تم فصل حساب Google (${student.googleEmail || ''}) عن الطالب (${student.name}) بنجاح!`
      });
    } catch (e: any) {
      setStatusMsg({ type: 'error', text: 'فشل فصل حساب Google: ' + (e?.message || String(e)) });
    } finally {
      setUnlinkingStudentId(null);
    }
  };

  // Filtered lists: Programmer is strictly hidden from non-developers
  const visibleTeachers = (teachers || []).filter(t => isDeveloper || !isTeacherDeveloper(t));
  const rankCounts = {
    developer: visibleTeachers.filter(t => resolveTeacherRank(t) === 'developer').length,
    supervisor: visibleTeachers.filter(t => resolveTeacherRank(t) === 'supervisor').length,
    teacher: visibleTeachers.filter(t => resolveTeacherRank(t) === 'teacher').length,
    student: students.length
  };

  const filteredTeachers = visibleTeachers.filter(t => {
    const tRank = resolveTeacherRank(t);
    const matchesRank = rankFilter === 'all' || tRank === rankFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      (t.name || '').toLowerCase().includes(q) ||
      (t.username || '').toLowerCase().includes(q) ||
      (t.phone || '').includes(searchQuery);
    return matchesRank && matchesSearch;
  });

  const filteredStudents = (students || []).filter(
    s =>
      (s.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.id || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.phone || '').includes(searchQuery)
  );

  return (
    <div className="space-y-5 sm:space-y-6 w-full max-w-full">
      {/* Top Banner */}
      <div
        className="border-2 border-b-4 rounded-3xl p-4 sm:p-6 shadow-xs"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl border-2 border-b-4 flex items-center justify-center font-black shadow-xs shrink-0"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black font-heading truncate" style={{ color: lightTheme.text }}>
                تنظيم الرتب والحسابات السحابية
              </h2>
              <p className="text-xs font-semibold mt-0.5 leading-relaxed" style={{ color: lightTheme.subtext }}>
                هيكل واضح من ٤ رتب معتمدة: المطور العام، مشرف المجمع، معلم الحلقة، والطالب وولي الأمر.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenAddTeacher}
            className="w-full sm:w-auto min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black shadow-xs cursor-pointer transition-all hover:brightness-105 active:translate-y-[1px] shrink-0"
            style={{
              backgroundColor: lightTheme.accent,
              borderColor: lightTheme.accent,
              borderBottomColor: lightTheme.accentShadow,
              color: lightTheme.accentText
            }}
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>إضافة معلم / مشرف جديد</span>
          </button>
        </div>

        {/* Status Toast */}
        {statusMsg && (
          <div
            className={`mt-4 p-3.5 rounded-2xl border-2 text-xs font-bold flex items-center gap-2 ${
              statusMsg.type === 'success'
                ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#15803D]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />
            )}
            <span className="leading-relaxed">{statusMsg.text}</span>
          </div>
        )}
      </div>

      {/* 4-Tier Visual Rank Hierarchy Panel */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5">
        {(['developer', 'supervisor', 'teacher', 'student'] as PlatformRankId[]).map(rId => {
          const meta = RANK_HIERARCHY[rId];
          const count = rankCounts[rId];
          const isClickable = rId !== 'student' ? (rId !== 'developer' || isDeveloper) : true;
          const isSelected =
            (rId === 'student' && activeSubTab === 'students') ||
            (rId !== 'student' && activeSubTab === 'teachers' && rankFilter === rId);

          const RankIcon =
            rId === 'developer'
              ? Crown
              : rId === 'supervisor'
              ? ShieldCheck
              : rId === 'teacher'
              ? BookOpen
              : GraduationCap;

          return (
            <button
              key={rId}
              type="button"
              disabled={!isClickable}
              onClick={() => {
                if (rId === 'student') {
                  setActiveSubTab('students');
                } else {
                  setActiveSubTab('teachers');
                  setRankFilter(prev => (prev === rId ? 'all' : rId));
                }
              }}
              className={`text-right p-4 rounded-2xl border-2 border-b-4 transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                isSelected ? '-translate-y-0.5 shadow-md' : 'hover:-translate-y-0.5 shadow-xs'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
              style={{
                backgroundColor: lightTheme.card,
                borderColor: isSelected ? meta.accentHex : lightTheme.border,
                borderBottomColor: isSelected ? meta.shadowHex : lightTheme.cardShadow
              }}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl border-2 border-b-4 flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: meta.accentHex,
                      borderColor: meta.accentHex,
                      borderBottomColor: meta.shadowHex,
                      color: meta.textOnAccent
                    }}
                  >
                    <RankIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-black" style={{ color: lightTheme.isDark ? meta.accentHex : meta.textOnSoftHex }}>
                      {meta.badgeText}
                    </div>
                    <h3 className="text-sm font-black font-heading truncate" style={{ color: lightTheme.text }}>
                      {meta.label}
                    </h3>
                  </div>
                </div>
                <span
                  className="px-2.5 py-1 rounded-xl text-xs font-black tabular-nums shrink-0 border"
                  style={{
                    backgroundColor: meta.softBgHex,
                    borderColor: meta.softBorderHex,
                    color: meta.textOnSoftHex
                  }}
                >
                  {count}
                </span>
              </div>

              <p className="text-[11px] font-semibold leading-relaxed line-clamp-2" style={{ color: lightTheme.subtext }}>
                {meta.description}
              </p>

              <div className="flex items-center justify-between text-[10px] font-black pt-2 border-t w-full gap-2" style={{ borderColor: lightTheme.border }}>
                <span className="truncate" style={{ color: lightTheme.subtext }}>{meta.scopeSummary}</span>
                <span className="shrink-0" style={{ color: meta.accentHex }}>
                  {isSelected ? 'مفعّل ✓' : 'تصفية'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sub-tabs, Rank Filter Pills & Search */}
      <div
        className="border-2 border-b-4 rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveSubTab('teachers');
                requestCloudSyncRefresh('accounts', 'جاري تحديث حسابات المعلمين والمشرفين من قاعدة البيانات...');
              }}
              className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-black border-2 border-b-4 transition-all hover:brightness-105 cursor-pointer tabular-nums"
              style={activeSubTab === 'teachers' ? {
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              } : {
                backgroundColor: lightTheme.inputBg,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.text
              }}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>الكادر التعليمي ({visibleTeachers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSubTab('students');
                requestCloudSyncRefresh('accounts', 'جاري تحديث حسابات الطلاب من قاعدة البيانات...');
              }}
              className="min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-black border-2 border-b-4 transition-all hover:brightness-105 cursor-pointer tabular-nums"
              style={activeSubTab === 'students' ? {
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              } : {
                backgroundColor: lightTheme.inputBg,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.text
              }}
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              <span>بوابات الطلاب ({students.length})</span>
            </button>
          </div>

          {activeSubTab === 'teachers' && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1 sm:pt-0">
              {[
                { id: 'all', label: 'الكل' },
                ...(isDeveloper ? [{ id: 'developer', label: 'المطور العام' }] : []),
                { id: 'supervisor', label: 'المشرفون' },
                { id: 'teacher', label: 'المعلمون' }
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRankFilter(f.id as any)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-black border-2 transition-all hover:brightness-95 cursor-pointer"
                  style={rankFilter === f.id ? {
                    backgroundColor: lightTheme.accentSoft,
                    borderColor: lightTheme.accent,
                    color: lightTheme.accentInk
                  } : {
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.subtext
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: lightTheme.accentInk }} />
          <input
            type="text"
            placeholder="بحث بالاسم أو المعرف أو الهاتف..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full min-h-[42px] pr-10 pl-4 py-2 rounded-xl border-2 text-xs focus:outline-none font-medium"
            style={{
              backgroundColor: lightTheme.inputBg,
              borderColor: lightTheme.border,
              color: lightTheme.text
            }}
          />
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 1. TEACHERS & SUPERVISORS (MOBILE CARDS + DESKTOP TABLE)      */}
      {/* ------------------------------------------------------------- */}
      {activeSubTab === 'teachers' && (
        <>
          {/* Mobile & Tablet Card List (< lg) */}
          <div className="lg:hidden space-y-3">
            {filteredTeachers.length === 0 ? (
              <div
                className="border-2 rounded-3xl p-8 text-center text-xs font-bold"
                style={{
                  backgroundColor: lightTheme.card,
                  borderColor: lightTheme.border,
                  color: lightTheme.subtext
                }}
              >
                لا توجد حسابات مطابقة للبحث أو التصفية الحالية.
              </div>
            ) : (
              filteredTeachers.map(teacher => {
                const teacherRankId = resolveTeacherRank(teacher);
                const rankInfo = RANK_HIERARCHY[teacherRankId];
                const isDevAccount = teacherRankId === 'developer';
                const isSuperOrDev = teacherRankId === 'developer' || teacherRankId === 'supervisor';
                const teacherLoginUrl = `${getOrigin()}?u=${encodeURIComponent(teacher.id || teacher.username || '')}`;

                const teacherComplexes = getTeacherAllComplexes(teacher, teachers, complexes, halaqahs, false);
                const resolvedComplexNames: string[] = [];
                teacherComplexes.forEach(c => {
                  if (c && c.name && !resolvedComplexNames.includes(c.name)) {
                    resolvedComplexNames.push(c.name);
                  }
                });
                if (teacher.complexNames && Array.isArray(teacher.complexNames)) {
                  teacher.complexNames.forEach(cn => {
                    if (cn && typeof cn === 'string' && !resolvedComplexNames.includes(cn)) {
                      resolvedComplexNames.push(cn);
                    }
                  });
                }
                if (resolvedComplexNames.length === 0) {
                  const fallback = teacher.complexName || (complexes.find(c => c.id === teacher.complexId)?.name) || 'المجمع الرئيسي';
                  resolvedComplexNames.push(fallback);
                }

                const assignedHNames =
                  teacher.halaqahNames && teacher.halaqahNames.length > 0
                    ? teacher.halaqahNames
                    : teacher.halaqahIds && teacher.halaqahIds.length > 0
                    ? (halaqahs || []).filter(h => teacher.halaqahIds?.includes(h.id)).map(h => h.name)
                    : teacher.halaqahName
                    ? [teacher.halaqahName]
                    : ['جميع الحلقات'];

                return (
                  <div
                    key={teacher.id}
                    id={`account-mobile-${teacher.id}`}
                    data-item-id={teacher.id}
                    className="border-2 border-b-4 rounded-3xl p-4 space-y-3.5 shadow-xs"
                    style={{
                      backgroundColor: lightTheme.card,
                      borderColor: lightTheme.border,
                      borderBottomColor: lightTheme.cardShadow
                    }}
                  >
                    {/* Header Row */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl border-2 border-b-4 flex items-center justify-center font-black text-base shrink-0"
                          style={{
                            backgroundColor: rankInfo.accentHex,
                            borderColor: rankInfo.accentHex,
                            borderBottomColor: rankInfo.shadowHex,
                            color: rankInfo.textOnAccent
                          }}
                        >
                          {(teacher.name || teacher.username || 'م').charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-black truncate font-heading" style={{ color: lightTheme.text }}>
                            {teacher.name}
                          </h4>
                          <p className="text-[11px] font-bold truncate" style={{ color: lightTheme.subtext }}>
                            {teacher.title || rankInfo.shortLabel}
                          </p>
                        </div>
                      </div>

                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-black shrink-0 border"
                        style={{
                          backgroundColor: rankInfo.softBgHex,
                          borderColor: rankInfo.softBorderHex,
                          color: rankInfo.textOnSoftHex
                        }}
                      >
                        {isDevAccount ? <Crown className="w-3 h-3" /> : teacherRankId === 'supervisor' ? <ShieldCheck className="w-3 h-3" /> : <BookOpen className="w-3 h-3" />}
                        <span>{rankInfo.shortLabel}</span>
                      </span>
                    </div>

                    {/* Credentials Grid */}
                    <div
                      className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2 p-3 rounded-2xl border text-xs"
                      style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold block" style={{ color: lightTheme.subtext }}>اسم المستخدم</span>
                        <span className="font-mono font-bold truncate block" dir="ltr" style={{ color: lightTheme.text }}>
                          {teacher.username}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold block" style={{ color: lightTheme.subtext }}>كلمة المرور</span>
                        <span className="font-mono font-black truncate block" dir="ltr" style={{ color: lightTheme.accentInk }}>
                          {teacher.password || '123'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold block" style={{ color: lightTheme.subtext }}>رقم الهاتف</span>
                        <span className="font-mono font-bold tabular-nums truncate block" dir="ltr" style={{ color: lightTheme.text }}>
                          {teacher.phone || '-'}
                        </span>
                      </div>
                    </div>

                    {/* Role Upgrade Selector */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-black block" style={{ color: lightTheme.subtext }}>الرتبة والصلاحية / الترقية الفورية:</label>
                      <select
                        value={teacherRankId}
                        onChange={e => handleUpdateTeacherRole(teacher, e.target.value as 'developer' | 'supervisor' | 'teacher')}
                        className="w-full min-h-[42px] rounded-xl px-3 py-2 text-xs font-bold border-2 outline-none cursor-pointer"
                        style={{
                          backgroundColor: lightTheme.inputBg,
                          borderColor: lightTheme.border,
                          color: lightTheme.text
                        }}
                      >
                        <option value="developer">رتبة ١: مبرمج ومطور عام</option>
                        <option value="supervisor">رتبة ٢: مشرف مجمع</option>
                        <option value="teacher">رتبة ٣: معلم حلقة</option>
                      </select>
                    </div>

                    {/* Complex & Halaqahs Info */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-black"
                        style={{
                          backgroundColor: lightTheme.accentSoft,
                          borderColor: lightTheme.accentSoftBorder,
                          color: lightTheme.accentInk
                        }}
                      >
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span>{isDevAccount ? 'كافة المجمعات' : resolvedComplexNames.join(' و ')}</span>
                      </span>
                      {isSuperOrDev ? (
                        <span
                          className="px-2.5 py-1 rounded-lg border font-bold"
                          style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                        >
                          كامل الحلقات
                        </span>
                      ) : (
                        assignedHNames.map((hName, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-lg border font-bold"
                            style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                          >
                            {hName}
                          </span>
                        ))
                      )}
                    </div>

                    {/* Google Account Link Row */}
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl border"
                      style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
                    >
                      {teacher.isGoogleLinked ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#15803D] min-w-0">
                            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                            <span className="truncate font-mono" dir="ltr">{teacher.googleEmail || 'مرتبط'}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUnlinkTeacherGoogle(teacher)}
                            disabled={linkingTeacherId === teacher.id}
                            className="min-h-[36px] px-3 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] text-[11px] font-black cursor-pointer disabled:opacity-50"
                          >
                            {linkingTeacherId === teacher.id ? 'جاري الفصل...' : 'فصل Google'}
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>حساب Google غير مرتبط</span>
                          <button
                            type="button"
                            onClick={() => handleLinkTeacherGoogle(teacher)}
                            disabled={linkingTeacherId === teacher.id}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl border text-[11px] font-black inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor: lightTheme.card,
                              borderColor: lightTheme.border,
                              color: lightTheme.text
                            }}
                          >
                            <span>{linkingTeacherId === teacher.id ? 'جاري الربط...' : 'ربط حساب Google'}</span>
                          </button>
                        </>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="grid grid-cols-2 min-[420px]:grid-cols-4 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          window.location.href = `${getOrigin()}?u=${encodeURIComponent(teacher.id || teacher.username)}`;
                        }}
                        className="min-h-[42px] px-3 rounded-xl border-b-4 text-xs font-black inline-flex items-center justify-center gap-1.5 hover:brightness-105 cursor-pointer"
                        style={{
                          backgroundColor: lightTheme.accent,
                          borderBottomColor: lightTheme.accentShadow,
                          color: lightTheme.accentText
                        }}
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>فتح الحساب</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => copyToClipboard(teacherLoginUrl, teacher.id)}
                        className="min-h-[42px] px-3 rounded-xl border-2 text-xs font-black inline-flex items-center justify-center gap-1.5 hover:brightness-95 cursor-pointer"
                        style={{
                          backgroundColor: lightTheme.inputBg,
                          borderColor: lightTheme.border,
                          color: lightTheme.text
                        }}
                      >
                        {copiedId === teacher.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                            <span className="text-[#16A34A]">تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" style={{ color: lightTheme.accentInk }} />
                            <span>نسخ الرابط</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEditTeacher(teacher)}
                        className="min-h-[42px] px-3 rounded-xl border text-xs font-black inline-flex items-center justify-center gap-1.5 hover:brightness-95 cursor-pointer"
                        style={{
                          backgroundColor: lightTheme.accentSoft,
                          borderColor: lightTheme.accentSoftBorder,
                          color: lightTheme.accentInk
                        }}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTeacherToDelete(teacher)}
                        className="min-h-[42px] px-3 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table (>= lg) */}
          <div
            className="hidden lg:block overflow-x-auto rounded-3xl border-2 border-b-4 shadow-xs"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow
            }}
          >
            <table className="w-full text-right text-xs">
              <thead
                className="border-b-2 font-black"
                style={{
                  backgroundColor: lightTheme.accentSoft,
                  borderColor: lightTheme.accentSoftBorder,
                  color: lightTheme.accentInk
                }}
              >
                <tr>
                  <th className="p-4">اسم المعلم / الحساب</th>
                  <th className="p-4">اسم المستخدم</th>
                  <th className="p-4">كلمة المرور</th>
                  <th className="p-4">رقم الهاتف</th>
                  <th className="p-4">الرتبة والصلاحية / الترقية</th>
                  <th className="p-4">المجمع القرآني</th>
                  <th className="p-4">الحلقات المخصصة</th>
                  <th className="p-4 text-center">حساب Google</th>
                  <th className="p-4 text-center">رابط الدخول السريع</th>
                  <th className="p-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: lightTheme.border, color: lightTheme.text }}>
                {filteredTeachers.map(teacher => {
                  const teacherRankId = resolveTeacherRank(teacher);
                  const rankInfo = RANK_HIERARCHY[teacherRankId];
                  const isDevAccount = teacherRankId === 'developer';
                  const isSuperOrDev = teacherRankId === 'developer' || teacherRankId === 'supervisor';

                  const teacherLoginUrl = `${getOrigin()}?u=${encodeURIComponent(teacher.id || teacher.username || '')}`;

                  const teacherComplexes = getTeacherAllComplexes(teacher, teachers, complexes, halaqahs, false);
                  const resolvedComplexNames: string[] = [];
                  teacherComplexes.forEach(c => {
                    if (c && c.name && !resolvedComplexNames.includes(c.name)) {
                      resolvedComplexNames.push(c.name);
                    }
                  });
                  if (teacher.complexNames && Array.isArray(teacher.complexNames)) {
                    teacher.complexNames.forEach(cn => {
                      if (cn && typeof cn === 'string' && !resolvedComplexNames.includes(cn)) {
                        resolvedComplexNames.push(cn);
                      }
                    });
                  }
                  if (resolvedComplexNames.length === 0) {
                    const fallback = teacher.complexName || (complexes.find(c => c.id === teacher.complexId)?.name) || 'المجمع الرئيسي';
                    resolvedComplexNames.push(fallback);
                  }
                  const isMultiComplexTeacher = resolvedComplexNames.length > 1;

                  const assignedHNames =
                    teacher.halaqahNames && teacher.halaqahNames.length > 0
                      ? teacher.halaqahNames
                      : teacher.halaqahIds && teacher.halaqahIds.length > 0
                      ? (halaqahs || []).filter(h => teacher.halaqahIds?.includes(h.id)).map(h => h.name)
                      : teacher.halaqahName
                      ? [teacher.halaqahName]
                      : ['جميع الحلقات'];

                  return (
                    <tr
                      key={teacher.id}
                      id={`account-item-${teacher.id}`}
                      data-item-id={teacher.id}
                      className="hover:bg-[var(--omran-accent-soft)]/50 transition-colors"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-9 h-9 rounded-xl border-2 border-b-2 flex items-center justify-center font-black shrink-0"
                            style={{
                              backgroundColor: rankInfo.accentHex,
                              borderColor: rankInfo.accentHex,
                              borderBottomColor: rankInfo.shadowHex,
                              color: rankInfo.textOnAccent
                            }}
                          >
                            {(teacher.name || teacher.username || 'م').charAt(0)}
                          </div>
                          <div>
                            <div className="font-black flex items-center gap-1.5" style={{ color: lightTheme.text }}>
                              <span>{teacher.name}</span>
                            </div>
                            <div className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
                              {teacher.title || rankInfo.shortLabel}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="p-4 font-mono font-bold" dir="ltr" style={{ color: lightTheme.text }}>{teacher.username}</td>

                      <td className="p-4">
                        <span
                          className="px-2.5 py-1 rounded-lg font-mono font-black border"
                          dir="ltr"
                          style={{
                            backgroundColor: lightTheme.accentSoft,
                            borderColor: lightTheme.accentSoftBorder,
                            color: lightTheme.accentInk
                          }}
                        >
                          {teacher.password || '123'}
                        </span>
                      </td>

                      <td className="p-4 font-mono tabular-nums" dir="ltr" style={{ color: lightTheme.subtext }}>{teacher.phone || '-'}</td>

                      <td className="p-3 sm:p-4 min-w-[195px]">
                        <div className="flex flex-col gap-1.5">
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-black border-2 border-b-2 w-fit"
                            style={{
                              backgroundColor: rankInfo.accentHex,
                              borderColor: rankInfo.accentHex,
                              borderBottomColor: rankInfo.shadowHex,
                              color: rankInfo.textOnAccent
                            }}
                          >
                            {isDevAccount ? (
                              <Crown className="w-3.5 h-3.5" />
                            ) : teacherRankId === 'supervisor' ? (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            ) : (
                              <BookOpen className="w-3.5 h-3.5" />
                            )}
                            <span>{rankInfo.label}</span>
                          </span>

                          <div className="flex items-center gap-1 mt-1">
                            <span className="text-[10px] font-bold shrink-0" style={{ color: lightTheme.subtext }}>الترقية:</span>
                            <select
                              value={teacherRankId}
                              onChange={e => handleUpdateTeacherRole(teacher, e.target.value as 'developer' | 'supervisor' | 'teacher')}
                              className="w-full rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer focus:outline-none border"
                              style={{
                                backgroundColor: lightTheme.inputBg,
                                borderColor: lightTheme.border,
                                color: lightTheme.text
                              }}
                              title="ترقية أو تغيير رتبة وصلاحية هذا الحساب فورياً"
                            >
                              <option value="developer">رتبة ١: مبرمج ومطور عام</option>
                              <option value="supervisor">رتبة ٢: مشرف مجمع</option>
                              <option value="teacher">رتبة ٣: معلم حلقة</option>
                            </select>
                          </div>
                        </div>
                      </td>

                      <td className="p-4">
                        {isDevAccount ? (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-xl font-black"
                            style={{ backgroundColor: lightTheme.accent, color: lightTheme.accentText }}
                            title="صلاحية المبرمج: يمكنه التنقل بين كافة المجمعات بحرية تامة"
                          >
                            <Crown className="w-3 h-3" />
                            كافة المجمعات
                          </span>
                        ) : isMultiComplexTeacher ? (
                          <div className="flex flex-col gap-1 items-start min-w-[170px]">
                            <div
                              className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-xl border font-bold"
                              style={{
                                backgroundColor: lightTheme.accentSoft,
                                borderColor: lightTheme.accentSoftBorder,
                                color: lightTheme.text
                              }}
                            >
                              <Building2 className="w-3.5 h-3.5 shrink-0" style={{ color: lightTheme.accentInk }} />
                              <span>{resolvedComplexNames.join(' و ')}</span>
                            </div>
                            <span className="text-[10px] font-bold" style={{ color: lightTheme.subtext }}>
                              مشترك بين ({resolvedComplexNames.length}) مجمعات
                            </span>
                          </div>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-xl border font-bold"
                            style={{
                              backgroundColor: lightTheme.inputBg,
                              borderColor: lightTheme.border,
                              color: lightTheme.text
                            }}
                          >
                            <Building2 className="w-3.5 h-3.5" style={{ color: lightTheme.accentInk }} />
                            {resolvedComplexNames[0]}
                          </span>
                        )}
                      </td>

                      <td className="p-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {isSuperOrDev ? (
                            <span
                              className="text-[10px] px-2 py-0.5 rounded-lg border font-bold"
                              style={{
                                backgroundColor: lightTheme.accentSoft,
                                borderColor: lightTheme.accentSoftBorder,
                                color: lightTheme.accentInk
                              }}
                            >
                              كامل الحلقات
                            </span>
                          ) : assignedHNames.length > 0 ? (
                            assignedHNames.map((name, i) => {
                              const matchedH = halaqahs.find(h => h.name === name || (teacher.halaqahIds && teacher.halaqahIds[i] === h.id));
                              const hComp = matchedH?.complexId ? complexes.find(c => c.id === matchedH.complexId) : null;
                              return (
                                <span
                                  key={i}
                                  className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border font-bold"
                                  style={{
                                    backgroundColor: lightTheme.inputBg,
                                    borderColor: lightTheme.border,
                                    color: lightTheme.text
                                  }}
                                >
                                  <span>{name}</span>
                                  {isMultiComplexTeacher && hComp && (
                                    <span
                                      className="text-[9px] px-1 rounded font-bold border"
                                      style={{
                                        backgroundColor: lightTheme.accentSoft,
                                        borderColor: lightTheme.accentSoftBorder,
                                        color: lightTheme.accentInk
                                      }}
                                    >
                                      {hComp.name}
                                    </span>
                                  )}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-[10px] text-[#DC2626] font-bold">غير محدد</span>
                          )}
                        </div>
                      </td>

                      <td className="p-4 text-center">
                        {teacher.isGoogleLinked ? (
                          <div className="flex flex-col items-center gap-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0] text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3 text-[#16A34A] shrink-0" />
                              <span className="truncate max-w-[130px] font-mono" dir="ltr">{teacher.googleEmail}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUnlinkTeacherGoogle(teacher)}
                              disabled={linkingTeacherId === teacher.id}
                              className="text-[10px] text-[#DC2626] hover:text-[#B91C1C] font-bold underline cursor-pointer disabled:opacity-50"
                            >
                              {linkingTeacherId === teacher.id ? 'جاري الفصل...' : 'فصل حساب Google'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleLinkTeacherGoogle(teacher)}
                            disabled={linkingTeacherId === teacher.id}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border shadow-xs inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer disabled:opacity-50 transition-all"
                            style={{
                              backgroundColor: lightTheme.card,
                              borderColor: lightTheme.border,
                              color: lightTheme.text
                            }}
                            title="ربط حساب Google لهذا المعلم لتسجيل الدخول السريع"
                          >
                            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                            </svg>
                            <span>{linkingTeacherId === teacher.id ? 'جاري الربط...' : 'ربط Google'}</span>
                          </button>
                        )}
                      </td>

                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              window.location.href = `${getOrigin()}?u=${encodeURIComponent(teacher.id || teacher.username)}`;
                            }}
                            className="px-2.5 py-1.5 rounded-xl border-b-2 text-xs font-black inline-flex items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer"
                            style={{
                              backgroundColor: lightTheme.accent,
                              borderBottomColor: lightTheme.accentShadow,
                              color: lightTheme.accentText
                            }}
                            title="فتح والدخول لحساب هذا المعلم مباشرة"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>فتح الحساب</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(teacherLoginUrl, teacher.id)}
                            className="px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 transition-all cursor-pointer"
                            style={{
                              backgroundColor: lightTheme.inputBg,
                              borderColor: lightTheme.border,
                              color: lightTheme.text
                            }}
                            title="نسخ رابط الدخول المباشر لهذا المعلم"
                          >
                            {copiedId === teacher.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                <span className="text-[#16A34A]">تم النسخ</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" style={{ color: lightTheme.accentInk }} />
                                <span>نسخ الرابط</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditTeacher(teacher)}
                            className="p-2 rounded-xl border hover:brightness-95 transition-all cursor-pointer"
                            style={{
                              backgroundColor: lightTheme.accentSoft,
                              borderColor: lightTheme.accentSoftBorder,
                              color: lightTheme.accentInk
                            }}
                            title="تعديل بيانات الحساب"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setTeacherToDelete(teacher)}
                            className="p-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] transition-all cursor-pointer"
                            title="حذف الحساب"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. STUDENTS ACCOUNTS (MOBILE CARDS + DESKTOP TABLE)           */}
      {/* ------------------------------------------------------------- */}
      {activeSubTab === 'students' && (
        <>
          {/* Mobile & Tablet Card List (< lg) */}
          <div className="lg:hidden space-y-3">
            {filteredStudents.length === 0 ? (
              <div
                className="border-2 rounded-3xl p-8 text-center text-xs font-bold"
                style={{
                  backgroundColor: lightTheme.card,
                  borderColor: lightTheme.border,
                  color: lightTheme.subtext
                }}
              >
                لا توجد حسابات طلاب مطابقة للبحث الحالي.
              </div>
            ) : (
              filteredStudents.map(student => {
                const portalUrl = `${getOrigin()}?portal=${encodeURIComponent(student.id)}`;
                const halaqahObj = halaqahs.find(h => h.id === student.halaqahId);
                const halaqahName = halaqahObj ? halaqahObj.name : student.halaqahName || 'غير مسند';
                const isHighlighted = initialStudentToDeleteId === student.id;

                return (
                  <div
                    key={student.id}
                    id={`student-mobile-${student.id}`}
                    data-item-id={student.id}
                    className={`border-2 border-b-4 rounded-3xl p-4 space-y-3 shadow-xs transition-all ${
                      isHighlighted ? 'ring-2 ring-[#FECACA]' : ''
                    }`}
                    style={{
                      backgroundColor: lightTheme.card,
                      borderColor: isHighlighted ? '#DC2626' : lightTheme.border,
                      borderBottomColor: isHighlighted ? '#991B1B' : lightTheme.cardShadow
                    }}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl border-2 flex items-center justify-center font-black text-base shrink-0"
                          style={{
                            backgroundColor: lightTheme.accentSoft,
                            borderColor: lightTheme.accentSoftBorder,
                            color: lightTheme.accentInk
                          }}
                        >
                          {(student.name || 'ط').charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-sm font-black truncate font-heading" style={{ color: lightTheme.text }}>
                              {student.name}
                            </h4>
                            {isHighlighted && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#DC2626] text-white font-black">
                                المطلوب حذفه
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-bold truncate" style={{ color: lightTheme.subtext }}>
                            {halaqahName} • المستوى: {student.level}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div
                      className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2 p-3 rounded-2xl border text-xs"
                      style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold block" style={{ color: lightTheme.subtext }}>معرّف الطالب</span>
                        <span className="font-mono font-bold truncate block" dir="ltr" style={{ color: lightTheme.text }}>
                          {student.id}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold block" style={{ color: lightTheme.subtext }}>رمز الدخول</span>
                        <span className="font-mono font-black truncate block" dir="ltr" style={{ color: lightTheme.accentInk }}>
                          {student.password || '123'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold block" style={{ color: lightTheme.subtext }}>هاتف التواصل</span>
                        <span className="font-mono font-bold tabular-nums truncate block" dir="ltr" style={{ color: lightTheme.text }}>
                          {student.phone || '-'}
                        </span>
                      </div>
                    </div>

                    {student.isGoogleLinked && (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#ECFDF5] border border-[#BBF7D0]">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#15803D] min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                          <span className="truncate font-mono" dir="ltr">{student.googleEmail || 'مرتبط بحساب Google'}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUnlinkStudentGoogle(student)}
                          disabled={unlinkingStudentId === student.id}
                          className="min-h-[36px] px-3 rounded-xl bg-white hover:bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] text-[11px] font-black cursor-pointer disabled:opacity-50"
                        >
                          {unlinkingStudentId === student.id ? 'جاري الفصل...' : 'فصل Google'}
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-2 min-[420px]:grid-cols-4 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          window.location.href = `${getOrigin()}?portal=${encodeURIComponent(student.id)}`;
                        }}
                        className="min-h-[42px] px-3 rounded-xl border-b-4 text-xs font-black inline-flex items-center justify-center gap-1.5 hover:brightness-105 cursor-pointer"
                        style={{
                          backgroundColor: lightTheme.accent,
                          borderBottomColor: lightTheme.accentShadow,
                          color: lightTheme.accentText
                        }}
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>فتح البوابة</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => copyToClipboard(portalUrl, student.id)}
                        className="min-h-[42px] px-3 rounded-xl border-2 text-xs font-black inline-flex items-center justify-center gap-1.5 hover:brightness-95 cursor-pointer"
                        style={{
                          backgroundColor: lightTheme.inputBg,
                          borderColor: lightTheme.border,
                          color: lightTheme.text
                        }}
                      >
                        {copiedId === student.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                            <span className="text-[#16A34A]">تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" style={{ color: lightTheme.accentInk }} />
                            <span>نسخ الرابط</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEditStudent(student)}
                        className="min-h-[42px] px-3 rounded-xl border text-xs font-black inline-flex items-center justify-center gap-1.5 hover:brightness-95 cursor-pointer"
                        style={{
                          backgroundColor: lightTheme.accentSoft,
                          borderColor: lightTheme.accentSoftBorder,
                          color: lightTheme.accentInk
                        }}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>

                      {onDeleteStudent && (
                        <button
                          type="button"
                          onClick={() => setStudentToDelete(student)}
                          className="min-h-[42px] px-3 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table (>= lg) */}
          <div
            className="hidden lg:block overflow-x-auto rounded-3xl border-2 border-b-4 shadow-xs"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow
            }}
          >
            <table className="w-full text-right text-xs">
              <thead
                className="border-b-2 font-black"
                style={{
                  backgroundColor: lightTheme.accentSoft,
                  borderColor: lightTheme.accentSoftBorder,
                  color: lightTheme.accentInk
                }}
              >
                <tr>
                  <th className="p-4">اسم الطالب</th>
                  <th className="p-4">معرّف الطالب (ID)</th>
                  <th className="p-4">رمز / كلمة المرور</th>
                  <th className="p-4">الحلقة</th>
                  <th className="p-4">هاتف التواصل</th>
                  <th className="p-4">حساب Google</th>
                  <th className="p-4 text-center">رابط البوابة المباشر</th>
                  <th className="p-4 text-center">إجراءات الحساب</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: lightTheme.border, color: lightTheme.text }}>
                {filteredStudents.map(student => {
                  const portalUrl = `${getOrigin()}?portal=${encodeURIComponent(student.id)}`;
                  const halaqahObj = halaqahs.find(h => h.id === student.halaqahId);
                  const halaqahName = halaqahObj ? halaqahObj.name : student.halaqahName || 'غير مسند';
                  const isHighlighted = initialStudentToDeleteId === student.id;

                  return (
                    <tr
                      key={student.id}
                      id={`student-item-${student.id}`}
                      data-item-id={student.id}
                      className={`transition-all ${
                        isHighlighted
                          ? 'bg-[#FEF2F2] ring-2 ring-[#DC2626]'
                          : 'hover:bg-[var(--omran-accent-soft)]/50'
                      }`}
                    >
                      <td className="p-4">
                        <div className="font-black flex items-center gap-1.5" style={{ color: isHighlighted ? '#0F172A' : lightTheme.text }}>
                          <span>{student.name}</span>
                          {isHighlighted && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#DC2626] text-white font-bold">
                              المطلوب حذفه
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-bold" style={{ color: isHighlighted ? '#475569' : lightTheme.subtext }}>المستوى: {student.level}</div>
                      </td>

                      <td className="p-4 font-mono" dir="ltr" style={{ color: isHighlighted ? '#334155' : lightTheme.subtext }}>{student.id}</td>

                      <td className="p-4">
                        <span
                          className="px-2 py-1 rounded-lg font-mono font-black border"
                          dir="ltr"
                          style={{
                            backgroundColor: lightTheme.accentSoft,
                            borderColor: lightTheme.accentSoftBorder,
                            color: lightTheme.accentInk
                          }}
                        >
                          {student.password || '123'}
                        </span>
                      </td>

                      <td className="p-4 font-bold" style={{ color: isHighlighted ? '#334155' : lightTheme.text }}>{halaqahName}</td>

                      <td className="p-4 font-mono" dir="ltr" style={{ color: isHighlighted ? '#475569' : lightTheme.subtext }}>{student.phone}</td>

                      <td className="p-4">
                        {student.isGoogleLinked ? (
                          <div className="flex flex-col gap-1 items-start">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0] text-[10px] font-bold" title={student.googleEmail || ''}>
                              <CheckCircle2 className="w-3 h-3 text-[#16A34A] shrink-0" />
                              <span className="truncate max-w-[110px] font-mono" dir="ltr">{student.googleEmail || 'مرتبط'}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUnlinkStudentGoogle(student)}
                              disabled={unlinkingStudentId === student.id}
                              className="px-2 py-0.5 rounded-lg bg-[#FEF2F2] hover:bg-[#DC2626] text-[#DC2626] hover:text-white border border-[#FECACA] text-[10px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer"
                              title="فصل حساب Google عن هذا الطالب"
                            >
                              <Trash2 className="w-2.5 h-2.5 shrink-0" />
                              <span>{unlinkingStudentId === student.id ? 'جاري الفصل...' : 'فصل الحساب'}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] font-bold" style={{ color: lightTheme.subtext }}>غير مرتبط</span>
                        )}
                      </td>

                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              window.location.href = `${getOrigin()}?portal=${encodeURIComponent(student.id)}`;
                            }}
                            className="px-2.5 py-1.5 rounded-xl border-b-2 text-xs font-black inline-flex items-center gap-1.5 hover:brightness-105 transition-all cursor-pointer"
                            style={{
                              backgroundColor: lightTheme.accent,
                              borderBottomColor: lightTheme.accentShadow,
                              color: lightTheme.accentText
                            }}
                            title="فتح بوابة الطالب مباشرة"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>فتح البوابة</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(portalUrl, student.id)}
                            className="px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 transition-all cursor-pointer"
                            style={{
                              backgroundColor: lightTheme.inputBg,
                              borderColor: lightTheme.border,
                              color: lightTheme.text
                            }}
                            title="نسخ رابط الدخول المباشر لبوابة الطالب"
                          >
                            {copiedId === student.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                <span className="text-[#16A34A]">تم النسخ</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" style={{ color: lightTheme.accentInk }} />
                                <span>نسخ الرابط</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditStudent(student)}
                            className="px-3 py-1.5 rounded-xl border font-black text-xs hover:brightness-95 transition-all cursor-pointer"
                            style={{
                              backgroundColor: lightTheme.accentSoft,
                              borderColor: lightTheme.accentSoftBorder,
                              color: lightTheme.accentInk
                            }}
                            title="تعديل كلمة مرور ورقم هاتف الطالب"
                          >
                            تعديل
                          </button>
                          {onDeleteStudent && (
                            <button
                              type="button"
                              onClick={() => setStudentToDelete(student)}
                              className="px-3 py-1.5 rounded-xl bg-[#FEF2F2] hover:bg-[#DC2626] text-[#DC2626] hover:text-white border border-[#FECACA] text-xs font-black inline-flex items-center gap-1 transition-all cursor-pointer"
                              title="حذف حساب الطالب نهائياً من المنظومة"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>حذف</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: DELETE STUDENT CONFIRMATION                            */}
      {/* ------------------------------------------------------------- */}
      {studentToDelete && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/50 backdrop-blur-sm overflow-y-auto overscroll-contain" dir="rtl">
          <div
            className="relative my-auto border-2 border-[#FECACA] border-b-4 border-b-[#DC2626] rounded-3xl p-5 sm:p-7 max-w-sm max-h-[90dvh] overflow-y-auto w-full shadow-2xl space-y-4 text-center"
            style={{ backgroundColor: lightTheme.card }}
          >
            <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mx-auto border-2 border-[#FECACA]">
              <Trash2 className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-black font-heading" style={{ color: lightTheme.text }}>تأكيد حذف حساب الطالب</h3>
              <p className="text-xs mt-2 leading-relaxed font-medium" style={{ color: lightTheme.subtext }}>
                هل أنت متأكد من رغبتك في حذف حساب الطالب <span className="font-black" style={{ color: lightTheme.accentInk }}>"{studentToDelete.name}"</span> نهائياً من قسم الحسابات؟
                <br />
                <span className="text-[#DC2626] text-[11px] font-bold">سيتم حذف حسابه وكافة بيانات اعتماده من قاعدة البيانات.</span>
              </p>
              {Boolean(studentToDelete.isGoogleLinked || studentToDelete.googleEmail) && (
                <div className="p-3 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs text-right mt-3 space-y-1">
                  <div className="font-black flex items-center gap-1.5">
                    <span>حساب Google مرتبط بهذا الطالب:</span>
                  </div>
                  <div className="font-mono text-xs text-[#0F172A] font-bold" dir="ltr">
                    {studentToDelete.googleEmail}
                  </div>
                  <div className="text-[11px] leading-tight">
                    سيتم فك ارتباط حساب Google وحذف بيانات اعتماده مع إتمام الحذف.
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingStudent}
                onClick={() => setStudentToDelete(null)}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl text-xs font-black border-2 border-b-4 hover:brightness-95 cursor-pointer"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  borderBottomColor: lightTheme.cardShadow,
                  color: lightTheme.text
                }}
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isDeletingStudent}
                onClick={async () => {
                  if (!studentToDelete || !onDeleteStudent) return;
                  setIsDeletingStudent(true);
                  try {
                    await onDeleteStudent(studentToDelete.id);
                    setStatusMsg({ type: 'success', text: `تم حذف حساب الطالب (${studentToDelete.name}) بنجاح!` });
                    setStudentToDelete(null);
                  } catch (e: any) {
                    setStatusMsg({ type: 'error', text: e.message || 'تعذر حذف الطالب' });
                  } finally {
                    setIsDeletingStudent(false);
                  }
                }}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl text-xs font-black bg-[#DC2626] hover:bg-[#B91C1C] border-b-4 border-[#991B1B] text-white cursor-pointer shadow-sm disabled:opacity-50 flex items-center justify-center gap-1"
              >
                {isDeletingStudent ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>جاري الحذف...</span>
                  </>
                ) : (
                  <span>تأكيد الحذف</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: ADD / EDIT TEACHER OR SUPERVISOR                       */}
      {/* ------------------------------------------------------------- */}
      {isEditingTeacher && editingTeacherData && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/50 backdrop-blur-sm overflow-y-auto overscroll-contain" dir="rtl">
          <div
            className="relative my-auto border-2 border-b-4 rounded-3xl p-4 sm:p-6 max-w-lg w-full shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto overscroll-contain flex flex-col"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow
            }}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b shrink-0" style={{ borderColor: lightTheme.border }}>
              <div className="flex items-center gap-2 text-base font-black font-heading min-w-0" style={{ color: lightTheme.text }}>
                <Users className="w-5 h-5 shrink-0" style={{ color: lightTheme.accentInk }} />
                <span className="truncate">{isNewTeacher ? 'إضافة معلم أو مشرف' : 'تعديل بيانات الحساب والصلاحيات'}</span>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => {
                  setIsEditingTeacher(false);
                  setEditingTeacherData(null);
                  setFoundTeacherByCode(null);
                  setSearchTeacherCode('');
                }}
                className="w-10 h-10 flex items-center justify-center rounded-xl hover:brightness-95 cursor-pointer shrink-0"
                style={{ backgroundColor: lightTheme.inputBg, color: lightTheme.subtext }}
              >
                ✕
              </button>
            </div>

            {isNewTeacher && (
              <div
                className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2 p-1.5 rounded-2xl border-2"
                style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAddMode('new');
                    setFoundTeacherByCode(null);
                    setCodeSearchError('');
                  }}
                  className="min-h-[42px] py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  style={addMode === 'new' ? {
                    backgroundColor: lightTheme.accent,
                    borderBottom: `2px solid ${lightTheme.accentShadow}`,
                    color: lightTheme.accentText
                  } : {
                    color: lightTheme.subtext
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إنشاء حساب جديد</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddMode('code');
                    setCodeSearchError('');
                  }}
                  className="min-h-[42px] py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  style={addMode === 'code' ? {
                    backgroundColor: lightTheme.accent,
                    borderBottom: `2px solid ${lightTheme.accentShadow}`,
                    color: lightTheme.accentText
                  } : {
                    color: lightTheme.subtext
                  }}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>مسجل بالفعل (بالرمز الفريد)</span>
                </button>
              </div>
            )}

            {isNewTeacher && addMode === 'code' ? (
              <div className="space-y-4 text-xs">
                <div
                  className="p-3.5 rounded-2xl border-2 space-y-1.5"
                  style={{
                    backgroundColor: lightTheme.accentSoft,
                    borderColor: lightTheme.accentSoftBorder,
                    color: lightTheme.accentInk
                  }}
                >
                  <div className="flex items-center gap-2 font-black text-xs" style={{ color: lightTheme.accentInk }}>
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>كيفية الحصول على الرمز الفريد للمعلم:</span>
                  </div>
                  <p className="text-[11px] leading-relaxed font-medium" style={{ color: lightTheme.subtext }}>
                    يقوم المعلم بالضغط على زر <strong>(الحساب)</strong> في الشريط العلوي للمنظومة، وسيظهر رمزه الفريد المكون من 6 أرقام في أعلى النافذة ليقوم بنسخه ومشاركته معك.
                  </p>
                </div>

                <div>
                  <label className="block font-black mb-1.5" style={{ color: lightTheme.text }}>
                    أدخل الرمز الفريد للمعلم (6 أرقام):
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="مثال: 482910"
                      value={searchTeacherCode}
                      onChange={e => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                        setSearchTeacherCode(val);
                        if (val.length === 6) {
                          handleSearchTeacherByCode(val);
                        } else {
                          setFoundTeacherByCode(null);
                          setCodeSearchError('');
                        }
                      }}
                      className="flex-1 min-h-[44px] border-2 rounded-xl px-3.5 py-2.5 text-base font-mono font-black tracking-widest text-center outline-none"
                      style={{
                        backgroundColor: lightTheme.inputBg,
                        borderColor: lightTheme.border,
                        color: lightTheme.accentInk
                      }}
                      dir="ltr"
                    />
                    <button
                      type="button"
                      disabled={isSearchingCode}
                      onClick={() => handleSearchTeacherByCode()}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl border-b-4 font-black text-xs cursor-pointer shrink-0 transition-all hover:brightness-105 flex items-center justify-center gap-1.5 disabled:opacity-50"
                      style={{
                        backgroundColor: lightTheme.accent,
                        borderBottomColor: lightTheme.accentShadow,
                        color: lightTheme.accentText
                      }}
                    >
                      {isSearchingCode ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>جارٍ البحث...</span>
                        </>
                      ) : (
                        <>
                          <Search className="w-4 h-4" />
                          <span>التحقق</span>
                        </>
                      )}
                    </button>
                  </div>
                  {codeSearchError && (
                    <div className="mt-2 p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs flex items-center gap-2 font-bold">
                      <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                      <span>{codeSearchError}</span>
                    </div>
                  )}
                </div>

                {foundTeacherByCode && (
                  <div
                    className="p-4 rounded-2xl border-2 border-[#BBF7D0] shadow-xs space-y-3.5"
                    style={{ backgroundColor: lightTheme.inputBg }}
                  >
                    <div className="flex items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: lightTheme.border }}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl border flex items-center justify-center font-black text-sm shrink-0"
                          style={{
                            backgroundColor: lightTheme.accentSoft,
                            borderColor: lightTheme.accentSoftBorder,
                            color: lightTheme.accentInk
                          }}
                        >
                          {foundTeacherByCode.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-black text-sm flex items-center gap-1.5 flex-wrap" style={{ color: lightTheme.text }}>
                            <span className="truncate">{foundTeacherByCode.name}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]">
                              معلم مسجل
                            </span>
                          </div>
                          <div className="text-[11px] font-mono truncate" dir="ltr" style={{ color: lightTheme.subtext }}>
                            @{foundTeacherByCode.username} {foundTeacherByCode.phone ? `• ${foundTeacherByCode.phone}` : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className="text-xs font-mono font-black px-2 py-1 rounded-lg border shrink-0"
                        dir="ltr"
                        style={{
                          backgroundColor: lightTheme.card,
                          borderColor: lightTheme.accentSoftBorder,
                          color: lightTheme.accentInk
                        }}
                      >
                        {foundTeacherByCode.teacherCode || getTeacherSixDigitCode(foundTeacherByCode)}
                      </span>
                    </div>

                    {complexes.length > 0 && (
                      <div>
                        <label className="block font-black mb-1" style={{ color: lightTheme.text }}>المجمع المستهدف للإلحاق:</label>
                        <select
                          value={primaryComplexId}
                          onChange={e => setPrimaryComplexId(e.target.value)}
                          className="w-full min-h-[42px] border-2 rounded-xl px-3 py-2 font-bold outline-none text-xs"
                          style={{
                            backgroundColor: lightTheme.card,
                            borderColor: lightTheme.border,
                            color: lightTheme.text
                          }}
                        >
                          {complexes.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="block font-black" style={{ color: lightTheme.text }}>حدد الحلقات التي سيتولى تدريسها في هذا المجمع:</label>
                      <div
                        className="max-h-36 overflow-y-auto space-y-1.5 p-2 rounded-xl border"
                        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
                      >
                        {halaqahs.map(h => {
                          const isChecked = selectedHalaqahIds.includes(h.id);
                          return (
                            <label
                              key={h.id}
                              onClick={() => handleToggleHalaqah(h.id)}
                              className="flex items-center gap-2 p-2 rounded-lg hover:bg-[var(--omran-accent-soft)] cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {}}
                                className="rounded w-4 h-4"
                                style={{ accentColor: lightTheme.accent }}
                              />
                              <span className="font-bold text-xs" style={{ color: lightTheme.text }}>{h.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleAttachTeacherByCode}
                      disabled={isSubmitting || selectedHalaqahIds.length === 0}
                      className="w-full min-h-[44px] py-2.5 rounded-xl border-b-4 font-black cursor-pointer shadow-sm transition-all hover:brightness-105 flex items-center justify-center gap-2 text-xs disabled:opacity-50"
                      style={{
                        backgroundColor: lightTheme.accent,
                        borderBottomColor: lightTheme.accentShadow,
                        color: lightTheme.accentText
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isSubmitting ? 'جاري الإلحاق...' : 'إلحاق المعلم بهذا المجمع والحلقات المحددة'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSaveTeacherForm} className="space-y-4 text-xs">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-black" style={{ color: lightTheme.text }}>اسم المعلم / المشرف الثلاثي * (إلزامي):</label>
                    {editingTeacherData.name && editingTeacherData.name.trim().length > 0 && (
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1 shrink-0 ${
                          getThreePartNameValidation(editingTeacherData.name, editingTeacherData.role === 'supervisor' ? 'مشرف' : 'معلم').isValid
                            ? 'bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]'
                            : 'border'
                        }`}
                        style={!getThreePartNameValidation(editingTeacherData.name, editingTeacherData.role === 'supervisor' ? 'مشرف' : 'معلم').isValid ? {
                          backgroundColor: lightTheme.accentSoft,
                          borderColor: lightTheme.accentSoftBorder,
                          color: lightTheme.accentInk
                        } : undefined}
                      >
                        {getThreePartNameValidation(editingTeacherData.name, editingTeacherData.role === 'supervisor' ? 'مشرف' : 'معلم').isValid ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            <span>ثلاثي معتمد</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3 h-3" />
                            <span>يلزم 3 مقاطع</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="مثال: الشيخ عبد الله بن محمد الدوسري"
                    value={editingTeacherData.name || ''}
                    onChange={e => setEditingTeacherData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full min-h-[42px] border-2 rounded-xl px-3 py-2 outline-none"
                    style={{
                      backgroundColor: lightTheme.inputBg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  />
                  <p className="text-[10px] mt-1 font-medium" style={{ color: lightTheme.subtext }}>
                    * يشترط تسجيل الاسم الثلاثي كاملاً (الاسم، اسم الأب، واسم العائلة).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-black mb-1" style={{ color: lightTheme.text }}>اسم المستخدم (للدخول):</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: abdullah"
                      value={editingTeacherData.username || ''}
                      onChange={e => setEditingTeacherData(prev => ({ ...prev, username: e.target.value }))}
                      className="w-full min-h-[42px] border-2 rounded-xl px-3 py-2 outline-none"
                      style={{
                        backgroundColor: lightTheme.inputBg,
                        borderColor: lightTheme.border,
                        color: lightTheme.text
                      }}
                      dir="ltr"
                    />
                  </div>

                  <div>
                    <label className="block font-black mb-1" style={{ color: lightTheme.text }}>كلمة المرور:</label>
                    <input
                      type="text"
                      required
                      placeholder="123"
                      value={editingTeacherData.password || ''}
                      onChange={e => setEditingTeacherData(prev => ({ ...prev, password: e.target.value }))}
                      className="w-full min-h-[42px] border-2 rounded-xl px-3 py-2 outline-none"
                      style={{
                        backgroundColor: lightTheme.inputBg,
                        borderColor: lightTheme.border,
                        color: lightTheme.text
                      }}
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-black mb-1" style={{ color: lightTheme.text }}>رقم الهاتف (الواتساب):</label>
                    <input
                      type="text"
                      placeholder="0500000000"
                      value={editingTeacherData.phone || ''}
                      onChange={e => setEditingTeacherData(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full min-h-[42px] border-2 rounded-xl px-3 py-2 outline-none"
                      style={{
                        backgroundColor: lightTheme.inputBg,
                        borderColor: lightTheme.border,
                        color: lightTheme.text
                      }}
                      dir="ltr"
                    />
                  </div>

                  <div>
                    <label className="block font-black mb-1" style={{ color: lightTheme.text }}>نوع الدور والصلاحية والترقية:</label>
                    <select
                      value={editingTeacherData.role || (editingTeacherData.isPrimary ? 'supervisor' : 'teacher')}
                      onChange={e => {
                        const val = e.target.value as 'developer' | 'supervisor' | 'teacher';
                        const isSuper = val === 'supervisor';
                        const isDev = val === 'developer';
                        setEditingTeacherData(prev => ({
                          ...prev,
                          role: val,
                          isPrimary: isSuper || isDev,
                          title: isDev ? 'مشرف ومطور المنظومة' : (isSuper ? 'معلم مشرف' : 'معلم حلقة ومحفظ')
                        }));
                      }}
                      className="w-full min-h-[42px] border-2 rounded-xl px-3 py-2 font-bold outline-none text-xs"
                      style={{
                        backgroundColor: lightTheme.inputBg,
                        borderColor: lightTheme.border,
                        color: lightTheme.text
                      }}
                    >
                      <option value="developer">مبرمج ومطور المنظومة (كامل الصلاحيات والتنقل بين كافة المجمعات)</option>
                      <option value="supervisor">معلم مشرف (إشراف كامل على مجمعه وحلقاته فقط - لا يتنقل)</option>
                      <option value="teacher">معلم حلقة ومحفظ (مخصص لحلقاته فقط ضمن مجمعه)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t" style={{ borderColor: lightTheme.border }}>
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="font-black flex items-center gap-1.5 text-xs" style={{ color: lightTheme.text }}>
                      <Building2 className="w-4 h-4" style={{ color: lightTheme.accentInk }} />
                      <span>تخصيص المجمعات القرآنية والحلقات:</span>
                    </label>
                    <span
                      className="text-[10px] font-bold border px-2.5 py-0.5 rounded-full flex items-center gap-1"
                      style={{
                        backgroundColor: lightTheme.accentSoft,
                        borderColor: lightTheme.accentSoftBorder,
                        color: lightTheme.accentInk
                      }}
                    >
                      <Sparkles className="w-3 h-3" />
                      ربط مباشر بحلقات في عدة مجمعات
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black mb-1" style={{ color: lightTheme.text }}>المجمع الرئيسي الافتراضي للحساب:</label>
                    <select
                      value={primaryComplexId}
                      onChange={e => {
                        setPrimaryComplexId(e.target.value);
                        if (e.target.value) {
                          setSelectedComplexIds(prev => prev.includes(e.target.value) ? prev : [...prev, e.target.value]);
                        }
                      }}
                      className="w-full min-h-[42px] border-2 rounded-xl px-3 py-2 font-bold outline-none text-xs"
                      style={{
                        backgroundColor: lightTheme.inputBg,
                        borderColor: lightTheme.border,
                        color: lightTheme.text
                      }}
                    >
                      {complexes.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {complexes.map(comp => {
                      const compHalaqahs = halaqahs.filter(h => (h.complexId || complexes[0]?.id) === comp.id);
                      const selectedCountInComp = compHalaqahs.filter(h => selectedHalaqahIds.includes(h.id)).length;
                      const isCompSelected = selectedComplexIds.includes(comp.id) || selectedCountInComp > 0 || comp.id === primaryComplexId;

                      return (
                        <div
                          key={comp.id}
                          className="p-3 rounded-2xl border-2 transition-all"
                          style={{
                            backgroundColor: isCompSelected ? lightTheme.accentSoft : lightTheme.inputBg,
                            borderColor: isCompSelected ? lightTheme.accentSoftBorder : lightTheme.border
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: lightTheme.border }}>
                            <label className="flex items-center gap-2 cursor-pointer font-black text-xs" style={{ color: lightTheme.text }}>
                              <input
                                type="checkbox"
                                checked={isCompSelected}
                                onChange={() => handleToggleComplexSelection(comp.id)}
                                className="rounded w-4 h-4 cursor-pointer"
                                style={{ accentColor: lightTheme.accent }}
                              />
                              <Building2 className="w-3.5 h-3.5" style={{ color: lightTheme.accentInk }} />
                              <span>{comp.name}</span>
                            </label>
                            <span
                              className="text-[10px] px-2 py-0.5 rounded-full font-black border"
                              style={selectedCountInComp > 0 ? {
                                backgroundColor: lightTheme.accent,
                                borderColor: lightTheme.accent,
                                color: lightTheme.accentText
                              } : {
                                backgroundColor: lightTheme.card,
                                borderColor: lightTheme.border,
                                color: lightTheme.subtext
                              }}
                            >
                              {selectedCountInComp > 0 ? `${selectedCountInComp} حلقات` : 'بدون حلقات'}
                            </span>
                          </div>

                          <div className="pt-2">
                            {compHalaqahs.length > 0 ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {compHalaqahs.map(h => {
                                  const isChecked = selectedHalaqahIds.includes(h.id);
                                  return (
                                    <label
                                      key={h.id}
                                      onClick={() => handleToggleHalaqah(h.id, comp.id)}
                                      className={`flex items-center gap-2 p-2.5 rounded-xl text-xs cursor-pointer transition-all ${
                                        isChecked ? 'border-2 font-black' : 'border hover:brightness-95'
                                      }`}
                                      style={{
                                        backgroundColor: lightTheme.card,
                                        borderColor: isChecked ? lightTheme.accent : lightTheme.border,
                                        color: isChecked ? lightTheme.accentInk : lightTheme.text
                                      }}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => {}}
                                        className="rounded w-4 h-4"
                                        style={{ accentColor: lightTheme.accent }}
                                      />
                                      <BookOpen
                                        className="w-3.5 h-3.5"
                                        style={{ color: isChecked ? lightTheme.accentInk : lightTheme.subtext }}
                                      />
                                      <span className="truncate">{h.name}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-[11px] italic py-1" style={{ color: lightTheme.subtext }}>لا توجد حلقات مسجلة في هذا المجمع بعد.</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Google Account Linking in Modal */}
                <div
                  className="border-2 rounded-2xl p-3.5 space-y-2"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span className="text-xs font-black" style={{ color: lightTheme.text }}>ربط حساب Google للدخول السريع:</span>
                    </div>
                    {editingTeacherData.isGoogleLinked ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] text-[10px] font-black border border-[#BBF7D0]">
                        مرتبط
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold" style={{ color: lightTheme.subtext }}>غير متصل</span>
                    )}
                  </div>

                  {editingTeacherData.isGoogleLinked ? (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 text-xs p-2.5 rounded-xl border"
                      style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
                    >
                      <span className="font-mono text-[11px] truncate max-w-[200px]" dir="ltr" style={{ color: lightTheme.text }}>
                        {editingTeacherData.googleEmail}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTeacherData(prev => ({
                            ...prev,
                            isGoogleLinked: false,
                            googleEmail: undefined,
                            googleUid: undefined,
                            googleName: undefined,
                            googlePhotoUrl: undefined
                          }));
                        }}
                        className="text-[11px] text-[#DC2626] hover:text-[#B91C1C] font-black underline cursor-pointer"
                      >
                        فصل حساب Google
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium" style={{ color: lightTheme.subtext }}>
                        يمكن لهذا المعلم تسجيل الدخول فوراً عبر حسابه في Google.
                      </span>
                      {!isNewTeacher && (
                        <button
                          type="button"
                          onClick={() => handleLinkTeacherGoogle(editingTeacherData as TeacherAccount)}
                          disabled={linkingTeacherId === editingTeacherData.id}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-black border shadow-xs inline-flex items-center gap-1.5 hover:brightness-95 cursor-pointer shrink-0 disabled:opacity-50"
                          style={{
                            backgroundColor: lightTheme.card,
                            borderColor: lightTheme.border,
                            color: lightTheme.text
                          }}
                        >
                          {linkingTeacherId === editingTeacherData.id ? 'جاري الربط...' : 'ربط الآن'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-3 border-t" style={{ borderColor: lightTheme.border }}>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 min-h-[44px] py-2.5 rounded-xl border-b-4 font-black cursor-pointer shadow-sm transition-all hover:brightness-105"
                    style={{
                      backgroundColor: lightTheme.accent,
                      borderBottomColor: lightTheme.accentShadow,
                      color: lightTheme.accentText
                    }}
                  >
                    {isSubmitting ? 'جاري الحفظ...' : 'حفظ الحساب سحابياً'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingTeacher(false);
                      setEditingTeacherData(null);
                    }}
                    className="min-h-[44px] py-2.5 px-4 rounded-xl border-2 font-bold hover:brightness-95 cursor-pointer"
                    style={{
                      backgroundColor: lightTheme.inputBg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: EDIT STUDENT PASSWORD                                  */}
      {/* ------------------------------------------------------------- */}
      {editingStudent && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/50 backdrop-blur-sm overflow-y-auto overscroll-contain" dir="rtl">
          <div
            className="relative my-auto border-2 border-b-4 rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto overscroll-contain flex flex-col"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow
            }}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b shrink-0" style={{ borderColor: lightTheme.border }}>
              <div className="flex items-center gap-2 text-base font-black font-heading" style={{ color: lightTheme.text }}>
                <Key className="w-5 h-5" style={{ color: lightTheme.accentInk }} />
                <span>تعديل بيانات دخول الطالب</span>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setEditingStudent(null)}
                className="w-10 h-10 flex items-center justify-center rounded-xl hover:brightness-95 cursor-pointer"
                style={{ backgroundColor: lightTheme.inputBg, color: lightTheme.subtext }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStudentPassword} className="space-y-4 text-xs">
              <div
                className="p-3 rounded-xl border"
                style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder }}
              >
                <div className="font-black" style={{ color: lightTheme.text }}>{editingStudent.name}</div>
                <div className="text-[11px] font-mono mt-0.5" dir="ltr" style={{ color: lightTheme.accentInk }}>ID: {editingStudent.id}</div>
              </div>

              <div>
                <label className="block font-black mb-1" style={{ color: lightTheme.text }}>رمز / كلمة مرور الدخول:</label>
                <input
                  type="text"
                  required
                  value={newStudentPassword}
                  onChange={e => setNewStudentPassword(e.target.value)}
                  className="w-full min-h-[42px] border-2 rounded-xl px-3 py-2 font-mono font-bold outline-none"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block font-black mb-1" style={{ color: lightTheme.text }}>رقم الهاتف:</label>
                <input
                  type="text"
                  value={newStudentPhone}
                  onChange={e => setNewStudentPhone(e.target.value)}
                  className="w-full min-h-[42px] border-2 rounded-xl px-3 py-2 font-mono outline-none"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                  dir="ltr"
                />
              </div>

              <div
                className="p-3 rounded-xl border space-y-2"
                style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-black" style={{ color: lightTheme.text }}>حساب Google المرتبط:</span>
                  {editingStudent.isGoogleLinked ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0] text-[11px] font-mono" dir="ltr">
                      <CheckCircle2 className="w-3 h-3 text-[#16A34A]" />
                      {editingStudent.googleEmail || 'مرتبط'}
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>غير مرتبط بأي حساب Google</span>
                  )}
                </div>

                {editingStudent.isGoogleLinked && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => handleUnlinkStudentGoogle(editingStudent)}
                      disabled={unlinkingStudentId === editingStudent.id}
                      className="w-full min-h-[40px] py-2 px-3 rounded-lg bg-[#FEF2F2] hover:bg-[#DC2626] text-[#DC2626] hover:text-white border border-[#FECACA] text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{unlinkingStudentId === editingStudent.id ? 'جاري فصل الحساب...' : 'فصل حساب Google عن هذا الطالب'}</span>
                    </button>
                    <p className="text-[10px] mt-1 text-center font-medium" style={{ color: lightTheme.subtext }}>
                      فصل الحساب يتيح للطالب أو طالب آخر ربط هذا البريد بحساب جديد دون تعارض.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 min-h-[44px] py-2.5 rounded-xl border-b-4 font-black cursor-pointer shadow-sm transition-all hover:brightness-105"
                  style={{
                    backgroundColor: lightTheme.accent,
                    borderBottomColor: lightTheme.accentShadow,
                    color: lightTheme.accentText
                  }}
                >
                  {isSubmitting ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="min-h-[44px] py-2.5 px-4 rounded-xl border-2 font-bold hover:brightness-95 cursor-pointer"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: DELETE TEACHER CONFIRMATION                            */}
      {/* ------------------------------------------------------------- */}
      {teacherToDelete && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm overscroll-contain" dir="rtl">
          <div
            className="border-2 border-[#FECACA] border-b-4 border-b-[#DC2626] rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 text-center"
            style={{ backgroundColor: lightTheme.card }}
          >
            <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mx-auto border border-[#FECACA]">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black" style={{ color: lightTheme.text }}>تأكيد حذف حساب المعلم</h3>
              <p className="text-xs mt-1 font-medium leading-relaxed" style={{ color: lightTheme.subtext }}>
                هل أنت متأكد من حذف حساب المعلم ({teacherToDelete.name})؟ لن يتمكن من تسجيل الدخول بعد الآن.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={handleConfirmDeleteTeacher}
                disabled={isSubmitting}
                className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] border-b-4 border-[#991B1B] text-white font-black text-xs cursor-pointer shadow-sm"
              >
                {isSubmitting ? 'جاري الحذف...' : 'نعم، حذف الحساب'}
              </button>
              <button
                type="button"
                onClick={() => setTeacherToDelete(null)}
                className="min-h-[44px] py-2.5 px-4 rounded-xl border-2 text-xs font-bold hover:brightness-95 cursor-pointer"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
