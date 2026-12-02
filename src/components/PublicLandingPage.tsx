import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Sparkles,
  ShieldCheck,
  Award,
  Users,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  HardDrive,
  ArrowLeft,
  Lock,
  ExternalLink,
  ChevronDown,
  GraduationCap,
  Database,
  Languages,
  Trophy,
  MessageCircle,
  ShieldAlert,
  Building2,
  Headphones,
  Palette,
  Video,
  UserPlus,
  BarChart3,
  Search,
  MapPin,
  Clock,
  LayoutGrid,
  ListFilter
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AnimatedBackground } from './AnimatedBackground';
import { QuranComplex, ComplexThemeConfig } from '../types';
import { resolveLightTheme } from '../lib/themeUtils';

interface PublicLandingPageProps {
  onOpenLogin: () => void;
  onOpenPrivacyPolicy: () => void;
  onOpenParentPortal?: () => void;
  appName?: string;
  activeComplex?: QuranComplex | null;
  theme?: ComplexThemeConfig | null;
}

interface LandingFeature {
  id: string;
  category: 'core' | 'teaching' | 'eval' | 'ai_meet' | 'admin' | 'family';
  title: string;
  icon: React.ElementType;
  tag: string;
  badge: string;
  headline: string;
  description: string;
  highlights: string[];
  previewSnippet?: {
    badgeText: string;
    subText: string;
    stat1: { label: string; val: string };
    stat2: { label: string; val: string };
  };
}

export const PublicLandingPage: React.FC<PublicLandingPageProps> = ({
  onOpenLogin,
  onOpenPrivacyPolicy,
  onOpenParentPortal,
  appName,
  activeComplex,
  theme
}) => {
  const lightTheme = resolveLightTheme(theme || activeComplex?.theme);
  const brandTitle = activeComplex?.name || appName || 'منظومة عُمْرَان';
  const [showEnglishOverview, setShowEnglishOverview] = useState(false);
  const [activeFeatureTab, setActiveFeatureTab] = useState<number>(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [featureSearch, setFeatureSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'tabs' | 'grid'>('tabs');

  const featureTabs: LandingFeature[] = [
    {
      id: 'theme',
      category: 'admin',
      title: 'تخصيص الهوية والألوان',
      icon: Palette,
      tag: 'ألوان وهوية لكل مجمع',
      badge: 'تخصيص كامل',
      headline: 'تخصيص متقدم لألوان الشعار وهوية كل مجمع قرآني بواجهة مشرقة ومنظمة',
      description: 'تمنح المنظومة كل مجمع قرآني استقلالية بصرية كاملة عبر محرك ألوان ديناميكي يتيح اختيار اللون التميزي وشعار المجمع واسم المشرف ليظهر في كشوفات الحضور والشهادات الرسمية.',
      highlights: [
        'تخصيص فوري للون المجمع والشعار الرسمي مع معاينة حية ومباشرة.',
        'تصميم مريح وواضح يرتكز على الخلفية البيضاء النظيفة والتباين العالي.',
        'إدراج شعار المجمع واسم المشرف في كشوفات الحضور والشهادات المعتمدة.',
        'مزامنة سحابية فورية للهوية بحيث تظهر موحدة لكافة معلمي وطلاب المجمع.'
      ],
      previewSnippet: {
        badgeText: 'هوية مجمع الفرقان لتحفيظ القرآن',
        subText: 'اللون التميزي: برتقالي مشرق • تصميم أبيض نظيف',
        stat1: { label: 'تخصيص الواجهة', val: 'شامل بالكامل' },
        stat2: { label: 'المزامنة السحابية', val: 'متزامنة لحظياً' }
      }
    },
    {
      id: 'complexes',
      category: 'admin',
      title: 'إدارة المجمعات والفصل السحابي',
      icon: Building2,
      tag: 'الهيكل التنظيمي والصلاحيات',
      badge: 'متعدد المجمعات',
      headline: 'إدارة مركزية مستقلة لكل مجمع قرآني مع صلاحيات متدرجة ودقيقة',
      description: 'بيئة تشغيل سحابية مرنة تفصل بيانات كل مجمع قرآني وتتيح إدارة الحلقات وتوزيع الطلاب وتعيين المعلمين والمشرفين بوضوح وانضباط.',
      highlights: [
        'عزل أو دمج بيانات المجمعات مع التبديل الفوري بنقرة واحدة للمطور والمشرف.',
        'ميزة الفصل السحابي لقواعد البيانات (Database Isolation) لربط كل مجمع بقاعدة مستقلة.',
        'سلم رتب منظم: المطور العام، مشرف المجمع، معلم الحلقة، الطالب وولي الأمر.',
        'سجل شامل للمشرفين والمعلمين مع ربط المعلم بعدة حلقات أو مجمعات.'
      ],
      previewSnippet: {
        badgeText: 'نظام المجمعات المتعددة',
        subText: '٥ مجمعات نشطة • إدارة سحابية مركزية موحدة',
        stat1: { label: 'عزل قواعد البيانات', val: 'Firebase Independent' },
        stat2: { label: 'التبديل بين المجمعات', val: 'فوري بنقرة واحدة' }
      }
    },
    {
      id: 'online_halaqahs',
      category: 'ai_meet',
      title: 'الحلقات أونلاين عبر Google Meet',
      icon: Video,
      tag: 'فصول افتراضية وبث مباشر',
      badge: 'Google Meet رسمي',
      headline: 'حلقات تحفيظ افتراضية متزامنة سحابياً مع Google Meet ومواعيد يومية محددة',
      description: 'منظومة قاعات افتراضية متزامنة في الوقت الحقيقي بين المشرف والمعلم والطلاب تتيح الانضمام بنقرة زر وفق جدول مواعيد منظم.',
      highlights: [
        'مزامنة حية لروابط Google Meet وتحديثها في Firestore لجميع الأطراف فورياً.',
        'تحديد مواعيد الحلقات اليومية بوقت البداية والنهاية وأيام الأسبوع النشطة.',
        'مؤشر حالة الحلقة وعداد تنازلي يوضح الوقت المتبقي على البدء.',
        'صلاحية إنشاء وتعديل الحلقات متاحة للمشرف والمعلم والمطور.'
      ],
      previewSnippet: {
        badgeText: 'حلقة الإتقان المسائية - Google Meet',
        subText: 'الموعد: ٥:٠٠ م - ٦:٣٠ م • رابط مباشر متزامن',
        stat1: { label: 'حالة البث', val: 'مباشر الآن' },
        stat2: { label: 'الحضور المتزامن', val: '١٨ طالباً' }
      }
    },
    {
      id: 'ai_assistant',
      category: 'ai_meet',
      title: 'المساعد القرآني الذكي',
      icon: Sparkles,
      tag: 'استعلام ذكي وخطط قرآنية',
      badge: 'ذكاء اصطناعي قرآني',
      headline: 'مساعد صوتي ونصي يفهم العربية ويستخرج المتشابهات والتفاسير والخطط',
      description: 'نموذج ذكاء اصطناعي قرآني مسخر لخدمة كتاب الله وإدارة الحلقات وتقديم استعلامات ذكية عن أي طالب وتوليد خطط علاجية وأسئلة اختبارات.',
      highlights: [
        'استعلام ذكي فوري عن سجلات أي طالب وحضوره ودرجاته بالمحادثة الطبيعية.',
        'استخراج دقيق لمتشابهات الآيات القرآنية والفروق اللفظية بين السور.',
        'تفسير الآيات ومعاني غريب القرآن وأسباب النزول الموثوقة.',
        'توليد خطط دراسية مخصصة وتوليد أسئلة اختبارات ذكية.'
      ],
      previewSnippet: {
        badgeText: 'المساعد القرآني الذكي',
        subText: 'استعلام: كم عدد أوجه الحفظ للطالب عمر هذا الشهر؟',
        stat1: { label: 'زمن الاستجابة', val: '٠.٣ ثانية' },
        stat2: { label: 'الدقة اللغوية', val: 'فصحى متقنة' }
      }
    },
    {
      id: 'students',
      category: 'core',
      title: 'إدارة الطلاب وخطط الختم وQR',
      icon: Users,
      tag: 'شامل للطلاب والملفات',
      badge: 'إدارة متكاملة',
      headline: 'ملفات تفاعلية للطلاب، استيراد إكسل جماعي، وخطط ختم قرآنية دقيقة',
      description: 'منظومة متقدمة لإدارة سجلات الطلاب، تصنيفهم حسب المستويات، وإصدار بطاقات باركود QR ذكية تحسب تاريخ الختم المستهدف تلقائياً.',
      highlights: [
        'استيراد جماعي سريع للطلاب من ملفات Excel بضغطة زر واحدة وتوزيعهم على الحلقات.',
        'بطاقة رقمية لكل طالب تحتوي على رمز QR لاستعراض ملفه ومشاركة رابطه.',
        'تصنيف الطلاب لثلاثة مستويات علمية (قوي، متوسط، ضعيف) لمراعاة الفروق الفردية.',
        'خطة ختم مخصصة تحسب تلقائياً موعد الختم المتوقع بناءً على معدل الحفظ اليومي.'
      ],
      previewSnippet: {
        badgeText: 'ملف الطالب: عبد الرحمن السعيد',
        subText: 'المستوى: متقدم • الخطة: ختم القرآن خلال ١٤ شهراً',
        stat1: { label: 'الأوجه المنجزة', val: '٣٤٠ وجهاً' },
        stat2: { label: 'موعد الختم المتوقع', val: '١٥ رمضان القادم' }
      }
    },
    {
      id: 'attendance',
      category: 'teaching',
      title: 'التحضير الذكي والسياج الجغرافي (GPS)',
      icon: CheckCircle2,
      tag: 'باركود • GPS • المواظبة',
      badge: 'انضباط فائق',
      headline: 'تسجيل حضور فوري، تحضير بالكاميرا، وسياج جغرافي للمسجد',
      description: 'نظام تحضير ذكي يدمج بين التحضير بضغطة زر والمسح السريع لرموز QR وتقييد التحضير جغرافياً داخل نطاق المسجد.',
      highlights: [
        'تسجيل الحضور لأربع حالات (حاضر، غائب، متأخر، معتذر) مع رصد وقت التسجيل.',
        'التحضير السريع بمسح رمز QR الخاص بالطالب عبر كاميرا الجوال.',
        'التحضير الجغرافي المقيد (Geofencing GPS) داخل نطاق المسجد المحدد.',
        'سلاسل المواظبة اليومية (Daily Streaks) ونقاط XP لتحفيز الطلاب.'
      ],
      previewSnippet: {
        badgeText: 'دفتر التحضير الذكي اليومي',
        subText: 'نسبة الحضور: ٩٨٪ • تم التحقق عبر نطاق GPS للمسجد',
        stat1: { label: 'طريقة التحضير', val: 'مسح QR بالكاميرا' },
        stat2: { label: 'أعلى سلسلة مواظبة', val: '٤٥ يوماً متواصلاً' }
      }
    },
    {
      id: 'recitation',
      category: 'teaching',
      title: 'سجل التسميع ومعايير التجويد',
      icon: BookOpen,
      tag: 'الحفظ والمراجعة وخطة الغد',
      badge: 'تقييم ثلاثي معتمد',
      headline: 'رصد دقيق للحفظ الجديد والمراجعة الصغرى والكبرى مع أحكام التجويد',
      description: 'المنهجية القرآنية المعتمدة عبر تقسيم التسميع إلى حفظ جديد ومراجعة صغرى ومراجعة كبرى لمنع التفلت.',
      highlights: [
        'معايير تجويد دقيقة: مخارج الحروف، الغنة، أحكام المدود، والطلاقة.',
        'رصد أخطاء التشكيل والتنبيهات وحساب النسبة المئوية آلياً.',
        'اقتراح خطة الغد ومقرر الحفظ التالي آلياً بحسب إنجاز الطالب.',
        'أرشيف تراكمي متكامل لمسيرة تسميع كل طالب منذ التحاقه.'
      ],
      previewSnippet: {
        badgeText: 'سجل التسميع اليومي',
        subText: 'الطالب: عبد الرحمن أحمد • سورة الشعراء (١ - ١٥)',
        stat1: { label: 'معايير التجويد', val: '٤.٩ / ٥' },
        stat2: { label: 'نقاط التميز المكتسبة', val: '+٢٥ نقطة' }
      }
    },
    {
      id: 'listening',
      category: 'teaching',
      title: 'مشغل الآيات والتكرار الصوتي',
      icon: Headphones,
      tag: 'بالرسم العثماني لمجمع الملك فهد',
      badge: 'المصحف المعلم',
      headline: 'استماع تفاعلي بالرسم العثماني المعتمد مع عداد تكرار منزلي آلي',
      description: 'نظام استماع صوتي يعرض الآيات آية بآية بالرسم العثماني متزامنة مع تلاوات كبار مشايخ العالم الإسلامي.',
      highlights: [
        'تحديد المقطع القرآني بدقة من الآية (أ) إلى الآية (ب) من قبل المعلم.',
        'تحديد عدد مرات التكرار المطلوبة واحتساب مرات الاستماع آلياً.',
        'إيداع نقاط التميز تلقائياً في حساب الطالب عند إتمام المقرر.',
        'أصوات كبار المشايخ: الحصري، المنشاوي، المعيقلي، الدوسري، العفاسي.'
      ],
      previewSnippet: {
        badgeText: 'سورة الشعراء - الآيات [٩ - ١٢]',
        subText: 'بصوت الشيخ محمود خليل الحصري (المصحف المعلم)',
        stat1: { label: 'التكرار المطلوب', val: '٥ مرات' },
        stat2: { label: 'الإنجاز المنزلي', val: 'مكتمل بنجاح' }
      }
    },
    {
      id: 'exams',
      category: 'eval',
      title: 'بنك الاختبارات ونماذج Google Forms',
      icon: FileText,
      tag: 'تصحيح آلي وتكامل سحابي',
      badge: 'Google Forms API',
      headline: 'إنشاء اختبارات قرآنية متقدمة وتوليد نماذج Google Forms وسحب الدرجات',
      description: 'بنك متكامل لاختبارات الحفظ والتجويد مع تكامل مباشر مع Google Forms لإنشاء النماذج وسحب نتائج الطلاب لحظياً.',
      highlights: [
        'بنك أسئلة قرآني متنوع: اختيار من متعدد، إكمال آيات، وأحكام التجويد.',
        'توليد نماذج Google Forms تلقائياً ورفعها على حساب Google الخاص بالمعلم.',
        'تعبئة اسم الطالب ومعرفه تلقائياً في رابط الاختبار.',
        'رصد فوري لدرجات الاختبار وربطها بسجل الطالب ولوحة الصدارة.'
      ],
      previewSnippet: {
        badgeText: 'اختبار تجويد جزء عمّ',
        subText: '٢٠ سؤالاً قياسياً • تصحيح سحابي فوري عبر Google Forms',
        stat1: { label: 'متوسط الدرجات', val: '٩٦٪' },
        stat2: { label: 'الشهادة الممنوحة', val: 'ممتاز مرتفع' }
      }
    },
    {
      id: 'certificates',
      category: 'eval',
      title: 'الشهادات الرقمية وقوالب التكريم',
      icon: Award,
      tag: 'طباعة فورية A4 وPDF',
      badge: 'مصمم تفاعلي',
      headline: 'مصمم شهادات متطور وقوالب إسلامية مزخرفة جاهزة للطباعة',
      description: 'أداة تصميم وطباعة شهادات التكريم القرآنية مع إمكانية الإصدار الجماعي وتصدير PDF عالي الدقة.',
      highlights: [
        'محرر تفاعلي لتعديل الخطوط والمسافات وإضافة الأختام وشعار المجمع.',
        'تعبئة تلقائية لبيانات الطالب واسم الحلقة والدرجة والتاريخ.',
        'تصدير الشهادات بصيغة PDF عالية الدقة وصور PNG.',
        'إصدار جماعي لكافة طلاب الحلقة المجتازين بنقرة واحدة.'
      ],
      previewSnippet: {
        badgeText: 'شهادة إتقان حفظ جزء تبارك',
        subText: 'معتمدة برقم توثيق رسمي وخاتم المجمع القرآني',
        stat1: { label: 'التقدير العام', val: 'ممتاز مع مرتبة الشرف' },
        stat2: { label: 'خيارات التصدير', val: 'طباعة A4 / PDF' }
      }
    },
    {
      id: 'leaderboard',
      category: 'eval',
      title: 'لوحة الشرف وتصنيف المتصدرين',
      icon: Trophy,
      tag: 'تحفيز وتنافس قرآني شريف',
      badge: 'معادلة نقاط عادلة',
      headline: 'لوحة شرف تفاعلية تجمع كافة محاور التميز مع تتويج فرسان الحلقات',
      description: 'نظام تصنيف وتكريم يجمع نقاط التسميع اليومية ونقاط الاختبارات والاستماع وسلاسل المواظبة.',
      highlights: [
        'معادلة نقاط موحدة ومحدثة لحظياً على مستوى الحلقة والمجمع.',
        'تتويج المراكز الأولى بأوسمة وكؤوس التميز.',
        'عرض تفصيلي لمصدر نقاط كل طالب بكل شفافية.',
        'تصنيفات متعددة لأبطال الحفظ والمواظبة والاختبارات.'
      ],
      previewSnippet: {
        badgeText: 'المتصدر الأول: أسامة البشير',
        subText: 'حلقة الإمام الشاطبي • إجمالي النقاط: ٤٢٠ نقطة',
        stat1: { label: 'نقاط التسميع', val: '+٢٤٠' },
        stat2: { label: 'نقاط الاختبارات', val: '+١٨٠' }
      }
    },
    {
      id: 'whatsapp',
      category: 'family',
      title: 'تقارير الواتساب وبوابة ولي الأمر',
      icon: MessageCircle,
      tag: 'تواصل فوري وشراكة أسرية',
      badge: 'بوابة إلكترونية وواتساب',
      headline: 'تقارير إنجاز يومية ترسل بنقرة واحدة عبر الواتساب مع بوابة ولي الأمر',
      description: 'تجسير التواصل بين المجمع والمنزل عبر رسائل واتساب ذكية وبوابة مستقلة لولي الأمر لمتابعة مسيرة ابنه.',
      highlights: [
        'بوابة إلكترونية سحابية مخصصة لكل طالب لمتابعة الحضور والتسميع.',
        'إرسال تقارير الواتساب اليومية بنقرة واحدة بنص منسق.',
        'إشعار فوري لولي الأمر في حال الغياب أو التأخر.',
        'تخصيص نماذج الرسائل المعتمدة لكل مناسبة.'
      ],
      previewSnippet: {
        badgeText: 'تقرير إنجاز يومي - واتساب',
        subText: 'تم بحمد الله تسميع ورد اليوم بإتقان',
        stat1: { label: 'حالة الحضور', val: 'حاضر في الموعد' },
        stat2: { label: 'خطة الغد المقررة', val: 'سورة القصص (١ - ١٠)' }
      }
    },
    {
      id: 'behavior',
      category: 'family',
      title: 'السجل السلوكي والتوجيه التربوي',
      icon: ShieldAlert,
      tag: 'غرس القيم والأخلاق',
      badge: 'بناء الشخصية القرآنية',
      headline: 'توثيق السلوكيات الإيجابية ورصد المخالفات مع توجيهات وحلول تربوية',
      description: 'أداة تربوية متخصصة للجمع بين حفظ الحروف والتخلق بأخلاق القرآن الكريم.',
      highlights: [
        'توثيق السلوكيات الإيجابية ومنح نقاط تعزيزية للطلاب.',
        'رصد المخالفات السلوكية وتصنيفها لمعالجتها تربوياً.',
        'اقتراح توجيهات عملية تناسب كل حالة.',
        'توليد تقارير سلوكية دورية للمشاركة مع الإدارة وولي الأمر.'
      ],
      previewSnippet: {
        badgeText: 'السجل التربوي للطالب',
        subText: 'التعزيز: مبادرة في إعانة زملائه وحسن إنصات',
        stat1: { label: 'النقاط الإضافية', val: '+١٥ نقطة تعزيز' },
        stat2: { label: 'الحالة السلوكية', val: 'ممتاز ومثالي' }
      }
    },
    {
      id: 'teacher_attendance',
      category: 'admin',
      title: 'تحضير المعلمين ومناوبات الإشراف',
      icon: Clock,
      tag: 'انضباط الكادر والمناوبات',
      badge: 'إشراف إداري محكم',
      headline: 'سجل حضور وانصراف المعلمين وتوثيق المناوبات الميدانية في المسجد',
      description: 'نظام إداري لضبط ومتابعة التزام المعلمين والمشرفين واحتساب ساعات العمل والمناوبات.',
      highlights: [
        'تسجيل حضور وانصراف المعلمين اليومي بدقة.',
        'جدولة وتوثيق مناوبات الإشراف الميداني.',
        'إحصائيات دورية وشهرية لنسب التزام المعلمين.',
        'تسهيل احتساب الحوافز بناءً على السجلات المعتمدة.'
      ],
      previewSnippet: {
        badgeText: 'سجل حضور الكادر التعليمي',
        subText: 'المعلم: فضيلة الشيخ / أحمد العتيبي • حلقة الفجر',
        stat1: { label: 'ساعة الحضور', val: '٠٤:٤٥ ص' },
        stat2: { label: 'نسبة الانضباط', val: '١٠٠٪' }
      }
    },
    {
      id: 'applications',
      category: 'family',
      title: 'بوابة القبول والتسجيل الإلكتروني',
      icon: UserPlus,
      tag: 'استقبال الطلاب من المنازل',
      badge: 'قبول وتسكين فوري',
      headline: 'رابط تسجيل عام لاستقبال الطلاب مع إشعار فوري واعتماد بنقرة زر',
      description: 'بوابة قبول عصرية تتيح لأولياء الأمور تسجيل أبنائهم عن بُعد مع تنبيه لحظي للإدارة.',
      highlights: [
        'رابط تسجيل عام ومستقل لكل مجمع لنشره عبر الواتساب.',
        'نموذج تسجيل إلكتروني يجمع بيانات الطالب والجزء المحفوظ.',
        'إشعار مباشر للإدارة فور وصول أي طلب جديد.',
        'فحص الطلب واعتماد الطالب وتسكينه في الحلقة بنقرة واحدة.'
      ],
      previewSnippet: {
        badgeText: 'طلب انضمام طالب جديد',
        subText: 'الطالب: يوسف المهدي • الحفظ السابق: ٣ أجزاء',
        stat1: { label: 'حالة الطلب', val: 'بانتظار الاعتماد' },
        stat2: { label: 'التسكين المقترح', val: 'حلقة البراعم' }
      }
    },
    {
      id: 'backup',
      category: 'admin',
      title: 'النسخ الاحتياطي والأرشفة السحابية',
      icon: Database,
      tag: 'أمان وتشفير سحابي دائم',
      badge: 'حماية كاملة',
      headline: 'تصدير واستيراد النسخ الاحتياطية (JSON) وترحيل البيانات بأمان',
      description: 'درع حماية لكافة سجلات المجمع يضمن حفظ البيانات واسترجاعها أو حفظها في Google Drive.',
      highlights: [
        'تصدير نسخة احتياطية شاملة بصيغة JSON آمنة.',
        'استيراد واسترجاع النسخ الاحتياطية مع معاينة البيانات.',
        'ترحيل البيانات بين قواعد بيانات Firebase بأمان.',
        'حفظ النسخ الاحتياطية في مجلد مخصص في Google Drive.'
      ],
      previewSnippet: {
        badgeText: 'أرشيف النسخ الاحتياطية',
        subText: 'النسخة الأخيرة: مكتملة بنجاح ومشفرة',
        stat1: { label: 'حجم النسخة', val: '٢.٤ ميجابايت' },
        stat2: { label: 'السجلات المحفوظة', val: '١,٢٥٠ طالباً وحلقة' }
      }
    },
    {
      id: 'reports',
      category: 'admin',
      title: 'التقارير والإحصائيات والطباعة',
      icon: BarChart3,
      tag: 'رسوم بيانية وكشوفات A4',
      badge: 'مؤشرات أداء شاملة',
      headline: 'لوحات بيانات تفاعلية وكشوفات رسمية جاهزة للطباعة وتصدير Excel',
      description: 'تقارير إحصائية تمكّن الإدارة من قياس منجزات الحلقات بدقة وتصدير كشوفات رسمية.',
      highlights: [
        'رسوم بيانية توضح نسب الحضور والغياب ومعدلات الإنجاز.',
        'متابعة عدد الأوجه المحفوظة لكل حلقة.',
        'كشوفات حضور وتسميع مجهزة للطباعة A4.',
        'تصدير البيانات بصيغة جداول Excel.'
      ],
      previewSnippet: {
        badgeText: 'التقرير الإحصائي الشهري',
        subText: 'إجمالي الأوجه المحفوظة هذا الشهر: ١,٤٢٠ وجهاً',
        stat1: { label: 'نسبة النجاح العام', val: '٩٧.٢٪' },
        stat2: { label: 'صيغ التصدير', val: 'PDF A4 / Excel' }
      }
    }
  ];

  const categories = [
    { id: 'all', name: 'الكل (١٧ محوراً)' },
    { id: 'admin', name: 'الهيكل والثيم والسحاب' },
    { id: 'ai_meet', name: 'حلقات Meet والذكاء الاصطناعي' },
    { id: 'core', name: 'الطلاب والخطط وQR' },
    { id: 'teaching', name: 'التحضير والتسميع والمصحف' },
    { id: 'eval', name: 'الاختبارات والشهادات والشرف' },
    { id: 'family', name: 'الولي والواتساب والتسجيل' }
  ];

  const filteredFeatures = useMemo(() => {
    return featureTabs.filter(item => {
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const query = featureSearch.trim().toLowerCase();
      if (!query) return matchesCategory;
      const matchesSearch =
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.headline.toLowerCase().includes(query) ||
        item.tag.toLowerCase().includes(query) ||
        item.badge.toLowerCase().includes(query) ||
        item.highlights.some(h => h.toLowerCase().includes(query));
      return matchesCategory && matchesSearch;
    });
  }, [featureSearch, selectedCategory, featureTabs]);

  const currentActiveTabFeature = filteredFeatures[activeFeatureTab] || filteredFeatures[0] || featureTabs[0];

  const faqs = [
    {
      q: 'هل تدعم المنظومة تشغيل وتخصيص عدة مجمعات وحلقات مستقلة؟',
      a: 'نعم، المنظومة مصممة بهيكل متعدد المجمعات يتيح إنشاء وإدارة مجمعات مستقلة تماماً، وتخصيص شعار وهوية كل مجمع مع خيار عزل قواعد البيانات السحابية.'
    },
    {
      q: 'كيف تعمل الحلقات القرآنية أونلاين عبر Google Meet؟',
      a: 'تتيح المنظومة إنشاء حلقات افتراضية وتحديد جدول مواعيدها اليومية وربطها برابط Google Meet المعتمد مع مزامنة فورية في Firestore.'
    },
    {
      q: 'ما هو دور المساعد القرآني الذكي؟',
      a: 'يوفر المساعد القرآني التفاعلي استعلاماً ذكياً فورياً عن سجلات الطلاب، استخراج المتشابهات اللفظية، التفسير، وصياغة الخطط العلاجية.'
    },
    {
      q: 'كيف يعمل نظام التحضير الذكي والسياج الجغرافي للمسجد (GPS)؟',
      a: 'يستطيع المعلم تحضير الطلاب بنقرة زر أو عبر مسح رمز QR، مع خيار التحضير الجغرافي المقيد بنطاق المسجد بالأمتار.'
    },
    {
      q: 'لماذا تطلب المنظومة أذونات Google Workspace (Sheets, Drive, Forms)؟',
      a: 'تطلب هذه الأذونات عند رغبة المعلم أو المشرف في تصدير الدرجات إلى Google Sheets أو إنشاء اختبارات Google Forms أو حفظ نسخ احتياطية في مجلد مخصص في Google Drive، وفق سياسة الاستخدام المحدود.'
    },
    {
      q: 'أين تُحفظ الشهادات الصادرة وهل يمكن للطالب وولي الأمر استعراضها؟',
      a: 'جميع الشهادات تُحفظ في الأرشيف السحابي وتظهر فوراً في بوابة الطالب وولي الأمر للطباعة أو الحفظ بصيغة PDF.'
    }
  ];

  return (
    <div
      className="min-h-screen min-h-[100dvh] font-sans w-full max-w-full overflow-x-clip relative transition-colors duration-300"
      style={{ backgroundColor: lightTheme.bg, color: lightTheme.text }}
      dir="rtl"
    >
      <AnimatedBackground />

      {/* Crisp Single-Row Sticky Header */}
      <header
        className="sticky top-0 z-50 backdrop-blur-md border-b-2 h-16 flex items-center w-full"
        style={{ backgroundColor: `${lightTheme.card}f2`, borderColor: lightTheme.border }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 w-full flex items-center justify-between gap-3">
          {/* Zone 1: Brand Emblem */}
          <div className="flex items-center gap-2.5 min-w-0">
            {activeComplex?.logoUrl ? (
              <img
                src={activeComplex.logoUrl}
                alt={brandTitle}
                className="w-10 h-10 rounded-xl object-contain border-2 border-b-4 p-0.5 shrink-0"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.accentSoftBorder,
                  borderBottomColor: lightTheme.accent
                }}
              />
            ) : (
              <div
                className="w-10 h-10 rounded-xl border-b-4 flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <BookOpen className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black font-heading truncate leading-tight" style={{ color: lightTheme.text }}>
                {brandTitle}
              </h1>
              <p className="text-[11px] font-bold hidden sm:block truncate" style={{ color: lightTheme.subtext }}>
                لإدارة الحلقات والمجمعات القرآنية
              </p>
            </div>
          </div>

          {/* Zone 2/3: Non-crowded Clean Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowEnglishOverview(!showEnglishOverview)}
              className="min-h-[40px] text-xs font-bold px-2.5 py-2 rounded-xl border-2 border-b-4 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:translate-y-[1px]"
              style={{
                backgroundColor: lightTheme.card,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.subtext
              }}
              title="Toggle English Overview for Google Reviewers"
            >
              <Languages className="w-4 h-4" style={{ color: lightTheme.accent }} />
              <span className="hidden md:inline">{showEnglishOverview ? 'العربية' : 'English'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPrivacyPolicy}
              className="min-h-[40px] text-xs font-bold px-2.5 py-2 rounded-xl border-2 border-b-4 transition-colors cursor-pointer hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:translate-y-[1px]"
              style={{
                backgroundColor: lightTheme.card,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.subtext
              }}
            >
              <ShieldCheck className="w-4 h-4" style={{ color: lightTheme.accent }} />
              <span>الخصوصية</span>
            </button>

            {onOpenParentPortal && (
              <button
                type="button"
                onClick={onOpenParentPortal}
                className="min-h-[40px] text-xs font-bold px-3 py-2 rounded-xl border-2 border-b-4 transition-colors cursor-pointer hidden md:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:translate-y-[1px]"
                style={{
                  backgroundColor: lightTheme.card,
                  borderColor: lightTheme.border,
                  borderBottomColor: lightTheme.cardShadow,
                  color: lightTheme.text
                }}
              >
                <GraduationCap className="w-4 h-4" style={{ color: lightTheme.accent }} />
                <span>بوابة ولي الأمر</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenLogin}
              className="min-h-[40px] px-3.5 sm:px-5 py-2 rounded-xl border-2 border-b-4 text-xs sm:text-sm font-black flex items-center gap-1.5 transition-all cursor-pointer active:translate-y-[1px] shrink-0 whitespace-nowrap hover:brightness-105"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>تسجيل الدخول</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 space-y-16 sm:space-y-20 pb-20">
        {/* English Reviewer Banner */}
        <AnimatePresence>
          {showEnglishOverview && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="border-b-4 px-4 sm:px-6 lg:px-8 py-6 text-left shadow-sm"
              style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.accent }}
              dir="ltr"
            >
              <div className="max-w-7xl mx-auto space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 font-black text-sm" style={{ color: lightTheme.accentInk }}>
                    <ShieldCheck className="w-5 h-5" style={{ color: lightTheme.accent }} />
                    <span>Google OAuth Verification Quick Reference Guide (English Summary)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowEnglishOverview(false)}
                    className="text-xs px-3 py-1 rounded-xl font-bold cursor-pointer"
                    style={{ backgroundColor: lightTheme.inputBg, color: lightTheme.text }}
                  >
                    Close Panel ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs" style={{ color: lightTheme.subtext }}>
                  <div className="p-4 rounded-2xl border space-y-1.5" style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}>
                    <strong className="block font-black" style={{ color: lightTheme.text }}>1. Application & Brand Identity</strong>
                    <p className="font-bold" style={{ color: lightTheme.accentInk }}>Name: Omran Quran Platform (منظومة عُمْرَان).</p>
                    <p>Full-featured educational web application dedicated to managing Quran memorization schools, halaqahs, attendance, and student evaluations.</p>
                  </div>

                  <div className="p-4 rounded-2xl border space-y-1.5" style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}>
                    <strong className="block font-black" style={{ color: lightTheme.text }}>2. Google Workspace Scopes</strong>
                    <p>Requested strictly on-demand by authorized supervisors/teachers for Google Sheets grade exports, Google Forms quizzes, and Drive encrypted JSON backups.</p>
                  </div>

                  <div className="p-4 rounded-2xl border space-y-1.5" style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}>
                    <strong className="block font-black" style={{ color: lightTheme.text }}>3. Privacy & Data Protection</strong>
                    <p>Zero data selling or third-party sharing. Strictly compliant with Google API Services User Data Policy & Limited Use requirements.</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* HERO SECTION */}
        <section className="pt-8 sm:pt-14 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
          <div
            className="border-2 border-b-4 rounded-[32px] p-6 sm:p-12 text-center space-y-6 shadow-sm"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
          >
            {activeComplex?.logoUrl ? (
              <img
                src={activeComplex.logoUrl}
                alt={brandTitle}
                className="w-16 h-16 mx-auto rounded-2xl object-contain border-2 border-b-4 p-1.5 shadow-sm"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.accentSoftBorder,
                  borderBottomColor: lightTheme.accent
                }}
              />
            ) : (
              <div
                className="w-16 h-16 mx-auto rounded-2xl border-b-4 flex items-center justify-center shadow-sm"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <BookOpen className="w-8 h-8" />
              </div>
            )}

            <div
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl border-2 text-xs sm:text-sm font-quran font-bold max-w-full flex-wrap"
              style={{
                backgroundColor: lightTheme.accentSoft,
                borderColor: lightTheme.accentSoftBorder,
                color: lightTheme.accentInk
              }}
            >
              <span>
                ﴿ إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ وَيُبَشِّرُ الْمُؤْمِنِينَ الَّذِينَ يَعْمَلُونَ الصَّالِحَاتِ أَنَّ لَهُمْ أَجْرًا كَبِيرًا ﴾
              </span>
              <span
                className="text-[11px] font-sans px-2 py-0.5 rounded-lg font-black border"
                style={{
                  backgroundColor: lightTheme.card,
                  color: lightTheme.accentInk,
                  borderColor: lightTheme.accentSoftBorder
                }}
              >
                الإسراء: ٩
              </span>
            </div>

            <h2 className="text-3xl sm:text-5xl font-black font-heading leading-tight tracking-tight" style={{ color: lightTheme.text }}>
              المنظومة الرقمية الشاملة لإدارة
              <span className="block mt-1.5" style={{ color: lightTheme.accent }}>
                حلقات ومجمعات القرآن الكريم
              </span>
            </h2>

            <p className="text-sm sm:text-base max-w-2xl mx-auto leading-relaxed font-semibold" style={{ color: lightTheme.subtext }}>
              منصة منظمة وواضحة تضم ١٧ محوراً تعليمياً وإدارياً: هيكل رتب مرتب من ٤ مستويات، حلقات Google Meet، المساعد القرآني الذكي، التحضير بـ GPS والباركود، التقييم الثلاثي، الشهادات، وبوابة ولي الأمر.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={onOpenLogin}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl border-2 border-b-4 text-sm sm:text-base font-black flex items-center justify-center gap-2.5 transition-all cursor-pointer active:translate-y-[1px] hover:brightness-105"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <span>دخول لوحة التحكم والبدء</span>
                <ArrowLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('features-explorer');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="w-full sm:w-auto px-7 py-4 rounded-2xl border-2 border-b-4 text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer active:translate-y-[1px]"
                style={{
                  backgroundColor: lightTheme.card,
                  borderColor: lightTheme.border,
                  borderBottomColor: lightTheme.cardShadow,
                  color: lightTheme.text
                }}
              >
                <Sparkles className="w-5 h-5" style={{ color: lightTheme.accent }} />
                <span>استكشاف المميزات الـ ١٧</span>
              </button>
            </div>

            {/* Mobile Quick Links Row for secondary portals */}
            <div className="flex md:hidden items-center justify-center gap-2 flex-wrap pt-1">
              {onOpenParentPortal && (
                <button
                  type="button"
                  onClick={onOpenParentPortal}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  <GraduationCap className="w-4 h-4" style={{ color: lightTheme.accent }} />
                  <span>بوابة ولي الأمر</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenPrivacyPolicy}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer sm:hidden"
                style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.subtext }}
              >
                <ShieldCheck className="w-4 h-4" style={{ color: lightTheme.accent }} />
                <span>سياسة الخصوصية</span>
              </button>
            </div>
          </div>

          {/* Quick Pillars */}
          <div className="grid grid-cols-1 min-[400px]:grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-4 pt-6 text-right">
            {[
              { title: 'الرتب والصلاحيات', desc: 'هيكل تنظيمي من ٤ رتب متدرجة', icon: ShieldCheck },
              { title: 'Google Meet', desc: 'حلقات أونلاين متزامنة وبث مباشر', icon: Video },
              { title: 'الذكاء الاصطناعي', desc: 'مساعد للمتشابهات والخطط والتقارير', icon: Sparkles },
              { title: 'التحضير بـ GPS', desc: 'سياج مكاني للمسجد ومواظبة يومية', icon: MapPin }
            ].map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="border-2 border-b-4 rounded-2xl p-4 sm:p-5 transition-colors shadow-xs"
                  style={{
                    backgroundColor: lightTheme.card,
                    borderColor: lightTheme.border,
                    borderBottomColor: lightTheme.cardShadow
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm sm:text-base font-black font-heading" style={{ color: lightTheme.text }}>
                      {pillar.title}
                    </span>
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: lightTheme.accentSoft, color: lightTheme.accent }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="text-xs font-semibold" style={{ color: lightTheme.subtext }}>{pillar.desc}</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* INTERACTIVE ALL-FEATURES EXPLORER */}
        <section id="features-explorer" className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6 scroll-mt-24">
          <div className="text-center space-y-2.5 max-w-3xl mx-auto">
            <span
              className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-xl border text-xs font-black"
              style={{
                backgroundColor: lightTheme.accentSoft,
                borderColor: lightTheme.accentSoftBorder,
                color: lightTheme.accentInk
              }}
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
              <span>موسوعة مميزات منصة عُمْرَان (١٧ نظاماً متكاملاً)</span>
            </span>
            <h3 className="text-2xl sm:text-3xl font-black font-heading" style={{ color: lightTheme.text }}>
              كل ما تحتاجه لإدارة الصرح القرآني بنظام وترتيب
            </h3>
          </div>

          {/* Search & Category Filters */}
          <div
            className="border-2 border-b-4 rounded-3xl p-4 sm:p-5 space-y-4 shadow-xs"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
          >
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative w-full sm:max-w-md">
                <Search className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: lightTheme.subtext }} />
                <input
                  type="text"
                  value={featureSearch}
                  onChange={(e) => {
                    setFeatureSearch(e.target.value);
                    setActiveFeatureTab(0);
                  }}
                  placeholder="ابحث في المميزات (الرتب، جوجل ميت، باركود، واتساب)..."
                  className="w-full pr-11 pl-8 py-2.5 rounded-xl border-2 focus:border-[var(--omran-accent)] text-xs sm:text-sm outline-none font-medium"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                />
                {featureSearch && (
                  <button
                    type="button"
                    onClick={() => setFeatureSearch('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-bold cursor-pointer"
                    style={{ color: lightTheme.accentInk }}
                  >
                    مسح
                  </button>
                )}
              </div>

              <div
                className="w-full sm:w-auto flex items-center gap-1.5 p-1 rounded-xl border-2 shrink-0"
                style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
              >
                <button
                  type="button"
                  onClick={() => setViewMode('tabs')}
                  className="flex-1 sm:flex-initial justify-center min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer"
                  style={
                    viewMode === 'tabs'
                      ? { backgroundColor: lightTheme.accent, color: lightTheme.accentText }
                      : { color: lightTheme.subtext }
                  }
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span>العرض التفاعلي</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className="flex-1 sm:flex-initial justify-center min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer"
                  style={
                    viewMode === 'grid'
                      ? { backgroundColor: lightTheme.accent, color: lightTheme.accentText }
                      : { color: lightTheme.subtext }
                  }
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>الشبكة الكاملة</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {categories.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setActiveFeatureTab(0);
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all border-2 border-b-3 cursor-pointer"
                    style={
                      isActive
                        ? {
                            backgroundColor: lightTheme.accent,
                            color: lightTheme.accentText,
                            borderColor: lightTheme.accent,
                            borderBottomColor: lightTheme.accentShadow
                          }
                        : {
                            backgroundColor: lightTheme.inputBg,
                            color: lightTheme.text,
                            borderColor: lightTheme.border,
                            borderBottomColor: lightTheme.cardShadow
                          }
                    }
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          {viewMode === 'tabs' && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                {filteredFeatures.map((tab, idx) => {
                  const TabIcon = tab.icon;
                  const isActive = activeFeatureTab === idx;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveFeatureTab(idx)}
                      className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all shrink-0 cursor-pointer border-2 border-b-4"
                      style={
                        isActive
                          ? {
                              backgroundColor: lightTheme.accent,
                              color: lightTheme.accentText,
                              borderColor: lightTheme.accent,
                              borderBottomColor: lightTheme.accentShadow
                            }
                          : {
                              backgroundColor: lightTheme.card,
                              color: lightTheme.text,
                              borderColor: lightTheme.border,
                              borderBottomColor: lightTheme.cardShadow
                            }
                      }
                    >
                      <TabIcon className="w-4 h-4" style={{ color: isActive ? lightTheme.accentText : lightTheme.accent }} />
                      <span>{tab.title}</span>
                    </button>
                  );
                })}
              </div>

              {currentActiveTabFeature && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentActiveTabFeature.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="border-2 border-b-4 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5 text-right"
                    style={{
                      backgroundColor: lightTheme.card,
                      borderColor: lightTheme.border,
                      borderBottomColor: lightTheme.cardShadow
                    }}
                  >
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span
                          className="text-[11px] px-3 py-1 rounded-lg font-black"
                          style={{ backgroundColor: lightTheme.accent, color: lightTheme.accentText }}
                        >
                          {currentActiveTabFeature.badge}
                        </span>
                        <span className="text-xs font-bold" style={{ color: lightTheme.accentInk }}>
                          {currentActiveTabFeature.tag}
                        </span>
                      </div>
                      {currentActiveTabFeature.previewSnippet && (
                        <div
                          className="px-3 py-1 rounded-xl border text-[11px] font-bold"
                          style={{
                            backgroundColor: lightTheme.accentSoft,
                            borderColor: lightTheme.accentSoftBorder,
                            color: lightTheme.accentInk
                          }}
                        >
                          {currentActiveTabFeature.previewSnippet.badgeText}
                        </div>
                      )}
                    </div>

                    <h4 className="text-xl sm:text-2xl font-black font-heading" style={{ color: lightTheme.text }}>
                      {currentActiveTabFeature.headline}
                    </h4>

                    <p className="text-xs sm:text-sm leading-relaxed max-w-4xl font-semibold" style={{ color: lightTheme.subtext }}>
                      {currentActiveTabFeature.description}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {currentActiveTabFeature.highlights.map((h, hIdx) => (
                        <div
                          key={hIdx}
                          className="flex items-start gap-2.5 p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold"
                          style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: lightTheme.accent }} />
                          <span className="leading-relaxed">{h}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={onOpenLogin}
                        className="px-6 py-3 rounded-2xl border-2 border-b-4 text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer hover:brightness-105"
                        style={{
                          backgroundColor: lightTheme.accent,
                          borderColor: lightTheme.accent,
                          borderBottomColor: lightTheme.accentShadow,
                          color: lightTheme.accentText
                        }}
                      >
                        <Lock className="w-4 h-4" />
                        <span>الدخول لتجربة الميزة الآن</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenPrivacyPolicy}
                        className="px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold border-2 border-b-4 cursor-pointer"
                        style={{
                          backgroundColor: lightTheme.card,
                          borderColor: lightTheme.border,
                          borderBottomColor: lightTheme.cardShadow,
                          color: lightTheme.text
                        }}
                      >
                        الاطلاع على سياسة الأمان والخصوصية
                      </button>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}
            </div>
          )}

          {viewMode === 'grid' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredFeatures.map((item) => {
                const ItemIcon = item.icon;
                return (
                  <div
                    key={item.id}
                    className="p-5 rounded-3xl border-2 border-b-4 transition-all flex flex-col justify-between space-y-4 text-right"
                    style={{
                      backgroundColor: lightTheme.card,
                      borderColor: lightTheme.border,
                      borderBottomColor: lightTheme.cardShadow
                    }}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="w-11 h-11 rounded-2xl border flex items-center justify-center"
                          style={{
                            backgroundColor: lightTheme.accentSoft,
                            borderColor: lightTheme.accentSoftBorder,
                            color: lightTheme.accent
                          }}
                        >
                          <ItemIcon className="w-5 h-5" />
                        </div>
                        <span
                          className="text-[11px] font-black px-2.5 py-0.5 rounded-lg border"
                          style={{
                            backgroundColor: lightTheme.accentSoft,
                            borderColor: lightTheme.accentSoftBorder,
                            color: lightTheme.accentInk
                          }}
                        >
                          {item.badge}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] font-bold block" style={{ color: lightTheme.subtext }}>{item.tag}</span>
                        <h4 className="text-base font-black font-heading mt-0.5" style={{ color: lightTheme.text }}>{item.title}</h4>
                      </div>
                      <p className="text-xs leading-relaxed font-medium" style={{ color: lightTheme.subtext }}>{item.description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="w-full py-2.5 rounded-xl text-xs font-black border transition-all flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-95"
                      style={{
                        backgroundColor: lightTheme.accentSoft,
                        borderColor: lightTheme.accentSoftBorder,
                        color: lightTheme.accentInk
                      }}
                    >
                      <span>دخول واستخدام الميزة</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* TRANSPARENT DATA USAGE & GOOGLE WORKSPACE DISCLOSURE */}
        <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div
            className="border-2 border-b-4 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-5" style={{ borderColor: lightTheme.border }}>
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-2xl border-b-4 flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: lightTheme.accent,
                    borderBottomColor: lightTheme.accentShadow,
                    color: lightTheme.accentText
                  }}
                >
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-black font-heading" style={{ color: lightTheme.text }}>
                    شفافية طلب البيانات واستخدام خدمات Google Workspace
                  </h3>
                  <p className="text-xs sm:text-sm font-medium mt-0.5" style={{ color: lightTheme.subtext }}>
                    توضيح شفاف لأغراض طلب أذونات Google وكيفية حماية بيانات مستخدمي المنظومة
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenPrivacyPolicy}
                className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black transition-all cursor-pointer shrink-0 flex items-center gap-1.5"
                style={{
                  backgroundColor: lightTheme.accentSoft,
                  borderColor: lightTheme.accentSoftBorder,
                  borderBottomColor: lightTheme.accent,
                  color: lightTheme.accentInk
                }}
              >
                <span>الاطلاع على سياسة الخصوصية كاملة</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl border space-y-2" style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}>
                <div className="flex items-center gap-2 text-[#16A34A]">
                  <FileSpreadsheet className="w-5 h-5" />
                  <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>جداول Google Sheets</h4>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: lightTheme.subtext }}>
                  تصدير سجلات درجات تسميع الطلاب وكشوف الحضور والغياب إلى جداول بيانات خاصة بحساب المعلم نفسه.
                </p>
              </div>

              <div className="p-5 rounded-2xl border space-y-2" style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}>
                <div className="flex items-center gap-2 text-[#0284C7]">
                  <FileText className="w-5 h-5" />
                  <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>نماذج Google Forms</h4>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: lightTheme.subtext }}>
                  تمكين المعلم من إنشاء اختبارات قرآنية إلكترونية تلقائياً واسترجاع درجات الإجابات لعرضها في لوحة المتصدرين.
                </p>
              </div>

              <div className="p-5 rounded-2xl border space-y-2" style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}>
                <div className="flex items-center gap-2" style={{ color: lightTheme.accent }}>
                  <HardDrive className="w-5 h-5" />
                  <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>مساحة Google Drive</h4>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: lightTheme.subtext }}>
                  حفظ أرشيف النسخ الاحتياطية المشفرة (JSON) داخل مجلد مخصص للمنصة باستخدام النطاق المقيد (drive.file) فقط.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4-TIER RANK HIERARCHY */}
        <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div
            className="border-2 border-b-4 rounded-3xl p-6 sm:p-8 space-y-6"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
          >
            <h3 className="text-xl font-black font-heading text-center" style={{ color: lightTheme.text }}>
              سلم الرتب التنظيمي ومستويات الصلاحيات في المنظومة
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {[
                {
                  tier: 'رتبة ١',
                  icon: ShieldCheck,
                  useAccent: true,
                  badgeBg: '',
                  title: 'المطور والمشرف العام',
                  desc: 'إدارة كافة المجمعات، التحكم في الحسابات وترقية الرتب، الفصل السحابي، والنسخ الاحتياطي العام.'
                },
                {
                  tier: 'رتبة ٢',
                  icon: Building2,
                  useAccent: false,
                  badgeBg: 'bg-[#D97706] text-white',
                  title: 'مشرف المجمع القرآني',
                  desc: 'إشراف كامل على حلقات المجمع ومعلميه وطلابه، اعتماد طلبات الانضمام وبوابة المجمع والتقارير.'
                },
                {
                  tier: 'رتبة ٣',
                  icon: BookOpen,
                  useAccent: false,
                  badgeBg: 'bg-[#16A34A] text-white',
                  title: 'معلم ومحفظ الحلقة',
                  desc: 'تحضير الطلاب، رصد الحفظ والمراجعة يومياً، عقد حلقات Google Meet، وإصدار تقارير الواتساب.'
                },
                {
                  tier: 'رتبة ٤',
                  icon: GraduationCap,
                  useAccent: false,
                  badgeBg: 'bg-[#0284C7] text-white',
                  title: 'الطالب وولي الأمر',
                  desc: 'متابعة الورد اليومي، مشغل التلاوة العثماني، أداء الاختبارات، ولوحة الشرف والمتجر القرآني.'
                }
              ].map((role) => {
                const RoleIcon = role.icon;
                return (
                  <div
                    key={role.title}
                    className="p-4 rounded-2xl border-2 space-y-2"
                    style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-black" style={{ color: lightTheme.text }}>
                        <RoleIcon className="w-4 h-4" style={{ color: lightTheme.accent }} />
                        <span>{role.title}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${role.badgeBg}`}
                        style={role.useAccent ? { backgroundColor: lightTheme.accent, color: lightTheme.accentText } : undefined}
                      >
                        {role.tier}
                      </span>
                    </div>
                    <p className="leading-relaxed font-medium" style={{ color: lightTheme.subtext }}>{role.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ ACCORDION SECTION */}
        <section className="px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-5">
          <div className="text-center space-y-1.5">
            <h3 className="text-2xl sm:text-3xl font-black font-heading" style={{ color: lightTheme.text }}>
              الأسئلة الشائعة حول المنظومة
            </h3>
            <p className="text-xs font-semibold" style={{ color: lightTheme.subtext }}>
              إجابات وافية على كافة الاستفسارات الفنية والإدارية
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border-2 border-b-4 overflow-hidden"
                  style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full p-4 sm:p-5 text-right flex items-center justify-between gap-4 text-sm font-black cursor-pointer transition-colors"
                    style={{ color: lightTheme.text }}
                  >
                    <span className="leading-relaxed">{faq.q}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} style={{ color: lightTheme.accent }} />
                  </button>
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25 }}
                        className="px-5 pb-5 text-xs leading-relaxed border-t pt-3 font-medium"
                        style={{ borderColor: lightTheme.border, color: lightTheme.subtext }}
                      >
                        {faq.a}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>

        {/* BOTTOM CTA */}
        <section className="px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
          <div
            className="border-2 border-b-4 rounded-3xl p-6 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
            style={{
              backgroundColor: lightTheme.accentSoft,
              borderColor: lightTheme.accentSoftBorder,
              borderBottomColor: lightTheme.accent
            }}
          >
            <div className="space-y-2 text-center sm:text-right">
              <h3 className="text-xl sm:text-2xl font-black font-heading" style={{ color: lightTheme.text }}>
                ابدأ الآن باستخدام {brandTitle}
              </h3>
              <p className="text-xs sm:text-sm max-w-2xl leading-relaxed font-semibold" style={{ color: lightTheme.subtext }}>
                انضم إلى المجمعات والحلقات الرائدة في إدارة تحفيظ القرآن الكريم بدقة وأمان سحابي دائم.
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenLogin}
              className="w-full sm:w-auto px-8 py-4 rounded-2xl border-2 border-b-4 text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center justify-center gap-2 shrink-0 active:translate-y-[1px] hover:brightness-105"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              <span>دخول لوحة التحكم</span>
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer
        className="relative z-10 border-t-2 py-8 px-4 sm:px-6 lg:px-8 text-xs"
        style={{ borderColor: lightTheme.border, backgroundColor: lightTheme.card, color: lightTheme.subtext }}
      >
        <div className="max-w-7xl mx-auto space-y-5">
          <div className="flex flex-col md:flex-row items-center justify-between gap-5 text-center md:text-right">
            <div className="space-y-1">
              <div className="flex items-center justify-center md:justify-start gap-2 font-black text-sm" style={{ color: lightTheme.text }}>
                <BookOpen className="w-4 h-4" style={{ color: lightTheme.accent }} />
                <span>{brandTitle} • منظومة عُمْرَان لإدارة الحلقات والمجمعات القرآنية</span>
              </div>
              <p className="text-[11px] font-bold" style={{ color: lightTheme.accentInk }}>
                خدمة كتاب الله تعالى وأهل القرآن الكريم • إشراف وبرمجة: م. محمد منتصر
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap justify-center w-full md:w-auto">
              <button
                type="button"
                onClick={onOpenPrivacyPolicy}
                className="min-h-[42px] font-bold px-3.5 py-2 rounded-xl border-2 cursor-pointer flex items-center gap-1.5"
                style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
              >
                <ShieldCheck className="w-4 h-4" style={{ color: lightTheme.accent }} />
                <span>سياسة الخصوصية</span>
              </button>

              <button
                type="button"
                onClick={onOpenLogin}
                className="min-h-[42px] font-black px-4 py-2 rounded-xl border-b-4 cursor-pointer hover:brightness-105"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                تسجيل الدخول
              </button>

              <a
                href="mailto:fds421885@gmail.com"
                className="min-h-[42px] inline-flex items-center justify-center px-3.5 py-2 rounded-xl border-2 font-semibold"
                style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.subtext }}
              >
                <span className="font-mono font-bold" style={{ color: lightTheme.accentInk }} dir="ltr">fds421885@gmail.com</span>
              </a>
            </div>
          </div>

          <div className="pt-4 border-t text-center text-[11px] flex flex-col sm:flex-row items-center justify-between gap-2" style={{ borderColor: lightTheme.border, color: lightTheme.subtext }}>
            <span>© {new Date().getFullYear()} منظومة عُمْرَان - جميع الحقوق محفوظة.</span>
            <span>Omran Quran Platform • All Google API terms strictly respected.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
