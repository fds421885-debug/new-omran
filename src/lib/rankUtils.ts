import {
  TeacherAccount,
  isTeacherDeveloper,
  isTeacherSupervisor
} from '../types';

export type PlatformRankId = 'developer' | 'supervisor' | 'teacher' | 'student';

export interface RankMeta {
  id: PlatformRankId;
  tier: number;
  label: string;
  shortLabel: string;
  badgeText: string;
  description: string;
  scopeSummary: string;
  accentHex: string;
  shadowHex: string;
  softBgHex: string;
  softBorderHex: string;
  textOnSoftHex: string;
  textOnAccent: string;
  permissions: string[];
}

export const RANK_HIERARCHY: Record<PlatformRankId, RankMeta> = {
  developer: {
    id: 'developer',
    tier: 1,
    label: 'المطور والمشرف العام',
    shortLabel: 'المطور العام',
    badgeText: 'الرتبة ١ • القيادة العليا',
    description: 'صلاحية شاملة لإدارة كافة المجمعات، الحسابات والرتب، الفصل السحابي، والنسخ الاحتياطي.',
    scopeSummary: 'جميع المجمعات والحلقات والأنظمة',
    accentHex: '#EA580C',
    shadowHex: '#C2410C',
    softBgHex: '#FFF7ED',
    softBorderHex: '#FDBA74',
    textOnSoftHex: '#C2410C',
    textOnAccent: '#FFFFFF',
    permissions: [
      'التنقل وإدارة كافة المجمعات القرآنية',
      'إدارة الحسابات والرتب وترقية المشرفين والمعلمين',
      'النسخ الاحتياطي السحابي وإعدادات الذكاء الاصطناعي',
      'كامل صلاحيات الإشراف والتقييم والتقارير'
    ]
  },
  supervisor: {
    id: 'supervisor',
    tier: 2,
    label: 'مشرف المجمع القرآني',
    shortLabel: 'مشرف المجمع',
    badgeText: 'الرتبة ٢ • إدارة المجمع',
    description: 'إشراف كامل على المجمع المسند إليه وحلقاته ومعلميه وطلابه وبوابة القبول والتسجيل.',
    scopeSummary: 'حلقات ومستخدمو مجمعه المعتمد فقط',
    accentHex: '#D97706',
    shadowHex: '#B45309',
    softBgHex: '#FFFBEB',
    softBorderHex: '#FCD34D',
    textOnSoftHex: '#B45309',
    textOnAccent: '#FFFFFF',
    permissions: [
      'إدارة حلقات المجمع ومعلميه ونقل الطلاب',
      'اعتماد طلبات التسجيل الجديدة وبوابة المجمع',
      'ضبط خطط الختم والاختبارات والشهادات والمتجر',
      'متابعة تحضير المعلمين والتقارير الشاملة'
    ]
  },
  teacher: {
    id: 'teacher',
    tier: 3,
    label: 'معلم ومحفظ الحلقة',
    shortLabel: 'معلم الحلقة',
    badgeText: 'الرتبة ٣ • التدريس والمتابعة',
    description: 'إدارة الحلقات المسندة إليه يومياً من تحضير، تسميع، اختبارات، سلوك، وتواصل مع أولياء الأمور.',
    scopeSummary: 'الحلقات المسندة إليه فقط',
    accentHex: '#16A34A',
    shadowHex: '#15803D',
    softBgHex: '#F0FDF4',
    softBorderHex: '#86EFAC',
    textOnSoftHex: '#15803D',
    textOnAccent: '#FFFFFF',
    permissions: [
      'تحضير طلاب الحلقة وتسجيل الحضور الذاتي',
      'رصد التسميع اليومي وخطة الغد ومعايير التجويد',
      'إنشاء الاختبارات وإصدار الشهادات وتقارير الواتساب',
      'إدارة الحلقات أونلاين ولوحة الشرف والسلوك'
    ]
  },
  student: {
    id: 'student',
    tier: 4,
    label: 'الطالب وولي الأمر',
    shortLabel: 'طالب / ولي أمر',
    badgeText: 'الرتبة ٤ • بوابة الطالب',
    description: 'متابعة الورد اليومي والاستماع بالرسم العثماني والاختبارات ولوحة الشرف والمتجر القرآني.',
    scopeSummary: 'بوابة الطالب الخاصة وملف إنجازه',
    accentHex: '#0284C7',
    shadowHex: '#0369A1',
    softBgHex: '#F0F9FF',
    softBorderHex: '#7DD3FC',
    textOnSoftHex: '#0369A1',
    textOnAccent: '#FFFFFF',
    permissions: [
      'استعراض خطة الحفظ والمراجعة اليومية',
      'مشغل التلاوة العثماني واحتساب نقاط الاستماع',
      'أداء الاختبارات الإلكترونية واستعراض الشهادات',
      'التنافس في لوحة الشرف والاستبدال في المتجر'
    ]
  }
};

export function resolveTeacherRank(
  teacher?: Partial<TeacherAccount> | null,
  isDeveloperFlag?: boolean,
  isSupervisorFlag?: boolean
): PlatformRankId {
  if (isDeveloperFlag || (teacher && isTeacherDeveloper(teacher as TeacherAccount))) {
    return 'developer';
  }
  if (isSupervisorFlag || (teacher && isTeacherSupervisor(teacher as TeacherAccount))) {
    return 'supervisor';
  }
  return 'teacher';
}

export interface SidebarNavGroup {
  id: string;
  title: string;
  items: string[];
}

export const SIDEBAR_NAV_GROUPS: SidebarNavGroup[] = [
  {
    id: 'overview',
    title: 'القيادة والمتابعة',
    items: ['home', 'leaderboard', 'reports']
  },
  {
    id: 'halaqah_daily',
    title: 'الحلقات والطلاب',
    items: ['students', 'attendance', 'evaluation', 'behavior', 'online_halaqahs']
  },
  {
    id: 'motivation',
    title: 'الاختبارات والمحتوى',
    items: ['exams', 'certificates', 'store', 'library']
  },
  {
    id: 'staff_plans',
    title: 'الكادر والتواصل والخطط',
    items: ['teacher_attendance', 'parents', 'halaqah_plans']
  },
  {
    id: 'governance',
    title: 'الرتب والنظام السحابي',
    items: ['accounts', 'databases', 'developer_ai', 'error_monitor', 'backup']
  }
];
