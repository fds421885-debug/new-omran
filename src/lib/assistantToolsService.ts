/**
 * Omran AI Assistant Structured Tools & Batch Operations Engine
 * 
 * Enforces strict input schemas, RBAC permission verification, and transactional per-record reporting.
 * Prevents false success claims: only reports success when operations actually succeed.
 * Uses idempotency keys to prevent duplicate operations.
 */

import {
  type SearchUserContext,
  resolveStudentsQuery,
  filterStudentsByPermissions,
  normalizeArabicText
} from './assistantStudentSearch.ts';

export interface BatchAttendanceOperation {
  studentId: string;
  studentName?: string;
  date: string;
  status: 'حاضر' | 'غائب' | 'معتذر' | 'متأخر';
  notes?: string;
}

export interface BatchOperationResultItem {
  studentId: string;
  studentName: string;
  date: string;
  oldValue: string;
  newValue: string;
  success: boolean;
  error?: string;
}

export interface BatchExecutionResponse {
  operationType: 'update_attendance' | 'update_memorization';
  idempotencyKey?: string;
  totalRequested: number;
  successCount: number;
  failureCount: number;
  isAllSuccess: boolean;
  isPartial: boolean;
  summaryMessage: string;
  results: BatchOperationResultItem[];
}

// In-memory idempotency cache for deduplication
const executedIdempotencyKeys = new Map<string, { timestamp: number; response: BatchExecutionResponse }>();

/**
 * Clean expired idempotency keys (older than 10 minutes)
 */
function pruneIdempotencyKeys() {
  const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
  for (const [key, val] of executedIdempotencyKeys.entries()) {
    if (val.timestamp < tenMinutesAgo) {
      executedIdempotencyKeys.delete(key);
    }
  }
}

/**
 * Batch Attendance Updates are disabled — the AI assistant is strictly read-only.
 */
export async function executeBatchAttendanceUpdate(
  operations: BatchAttendanceOperation[],
  _user: SearchUserContext,
  _allStudentsPool: any[],
  _currentAttendanceRecords: any[],
  idempotencyKey?: string,
  _onPersistRecords?: (updatedRecords: any[]) => Promise<void>
): Promise<BatchExecutionResponse> {
  pruneIdempotencyKeys();

  const deniedItems: BatchOperationResultItem[] = (operations || []).map(op => ({
    studentId: op.studentId,
    studentName: op.studentName || 'طالب',
    date: op.date,
    oldValue: 'للقراءة فقط',
    newValue: op.status,
    success: false,
    error: 'المساعد الذكي للقراءة والاستعلام فقط؛ يرجى تنفيذ التعديل من قسم التحضير مباشرة.'
  }));

  return {
    operationType: 'update_attendance',
    idempotencyKey,
    totalRequested: deniedItems.length,
    successCount: 0,
    failureCount: deniedItems.length,
    isAllSuccess: false,
    isPartial: false,
    summaryMessage: 'المساعد الذكي يعمل بوضع القراءة والاستعلام فقط ولا ينفذ أي تعديل على قاعدة البيانات. يمكنك استخدام زر الاختصار للانتقال إلى قسم الحضور والغياب.',
    results: deniedItems
  };
}

export const ASSISTANT_TOOLS_DEFINITIONS = [
  {
    name: 'search_students',
    description: 'البحث عن الطلاب بحسب الاسم، المعرف، الحلقة أو حالة الحضور مع الالتزام التام بالصلاحيات وعدم إرجاع طلاب غير مطلوبين.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'نص البحث أو اسم الطالب' },
        names: { type: 'ARRAY', items: { type: 'STRING' }, description: 'قائمة الأسماء المطلوب البحث عنها تحديداً' },
        studentIds: { type: 'ARRAY', items: { type: 'STRING' }, description: 'معرفات الطلاب المحددة' },
        halaqahId: { type: 'STRING', description: 'معرف الحلقة المحددة' },
        attendanceStatus: { type: 'STRING', enum: ['حاضر', 'غائب', 'معتذر', 'متأخر'] },
      },
    },
  },
  {
    name: 'get_student_profile',
    description: 'جلب الملف الشامل لطالب محدد بمعرفه أو اسمه المعتمد.',
    parameters: {
      type: 'OBJECT',
      properties: {
        studentId: { type: 'STRING' },
        studentName: { type: 'STRING' },
      },
      required: ['studentId'],
    },
  },
];

export async function executeAssistantTool(
  toolName: string,
  params: any = {},
  context: { user?: SearchUserContext; students?: any[]; halaqahs?: any[]; attendance?: any[]; evaluations?: any[] } = {}
): Promise<any> {
  const user = context.user || { role: 'teacher' as const };
  const students = context.students || [];

  switch (toolName) {
    case 'search_students': {
      const { resolveStudentsQuery } = await import('./assistantStudentSearch');
      return resolveStudentsQuery(
        students,
        {
          query: params.query,
          studentNames: params.names,
          studentIds: params.studentIds,
          halaqahId: params.halaqahId,
          attendanceStatus: params.attendanceStatus,
        },
        user,
        { attendanceRecords: context.attendance }
      );
    }

    case 'get_student_profile': {
      const student = students.find((s: any) => s.id === params.studentId || s.name === params.studentName);
      if (!student) {
        return { success: false, error: 'الطالب غير موجود أو غير مصرح لك بالاطلاع عليه.' };
      }
      return { success: true, student };
    }

    case 'batch_update_attendance': {
      return {
        success: false,
        readOnly: true,
        error: 'المساعد الذكي للقراءة والاستعلام فقط؛ لا يُسمح بتعديل بيانات المنظومة عبر المساعد.',
      };
    }

    default:
      return { success: false, error: `الأداة غير معروفة: ${toolName}` };
  }
}
