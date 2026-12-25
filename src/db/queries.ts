import crypto from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  aiHistory,
  helpRequests,
  lessonProgress,
  lessons,
  notifications,
  users,
} from './schema.ts';
import type { AppRole } from '../middleware/auth.ts';
import { hashPassword, verifyPassword } from '../lib/session.ts';

const VALID_ROLES: AppRole[] = ['user', 'volunteer', 'trainer', 'admin'];
const OWNER_ADMIN_EMAIL = 'nadaelsyd410@gmail.com';

const DEFAULT_LESSONS = [
  {
    code: 'CRS-01',
    level: 'Beginner · Screen Reader',
    title: 'Keyboard Shortcuts & Audio Navigation',
    duration: '6 min listen',
    summary:
      'Learn how to move cleanly between headings, buttons, and forms using Tab, Shift+Tab, and Enter while relying on clear audio feedback.',
    question: 'Which key moves focus forward through interactive elements?',
    options: ['Tab key', 'Escape key', 'Spacebar only'],
    correctIndex: 0,
  },
  {
    code: 'CRS-02',
    level: 'Daily Independence · OCR',
    title: 'Scanning Printed Labels & Everyday Documents',
    duration: '8 min listen',
    summary:
      'Practical steps for framing receipts, medicine boxes, and study notes so text recognition extracts clean, readable words.',
    question: 'What helps get cleaner text when scanning a printed page?',
    options: [
      'Even lighting and keeping the page flat',
      'Tilting the camera sharply to the side',
      'Covering half of the text',
    ],
    correctIndex: 0,
  },
  {
    code: 'CRS-03',
    level: 'Assistive AI · Visual Interpretation',
    title: 'Asking Effective Follow-Up Questions in AI Vision',
    duration: '5 min listen',
    summary:
      'Discover how to ask targeted questions about spatial layout, expiration dates, color contrast, and street signs when analyzing photos.',
    question: 'Which follow-up question works best for reading a medicine bottle?',
    options: [
      'What is the dosage and expiration date printed on the label?',
      'Make up a random description',
      'Ignore the text completely',
    ],
    correctIndex: 0,
  },
];

export async function ensureSeedLessons() {
  try {
    const existing = await db.select({ id: lessons.id }).from(lessons).limit(1);
    if (existing.length === 0) {
      await db.insert(lessons).values(DEFAULT_LESSONS).onConflictDoNothing();
    }
  } catch (error) {
    console.error('Failed to seed default lessons:', error);
  }
}

async function resolveAssignedRole(cleanEmail: string, requestedRole?: string): Promise<AppRole> {
  const adminRows = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, 'admin'))
    .limit(1);

  let assignedRole: AppRole = 'user';
  const normalizedRequested = String(requestedRole || '').toLowerCase() as AppRole;

  if (cleanEmail === OWNER_ADMIN_EMAIL || adminRows.length === 0) {
    if (normalizedRequested === 'admin' || cleanEmail === OWNER_ADMIN_EMAIL) {
      assignedRole = 'admin';
    } else if (VALID_ROLES.includes(normalizedRequested)) {
      assignedRole = normalizedRequested;
    }
  } else if (
    normalizedRequested === 'user' ||
    normalizedRequested === 'volunteer' ||
    normalizedRequested === 'trainer'
  ) {
    assignedRole = normalizedRequested;
  }
  return assignedRole;
}

export async function checkEmailExists(email: string) {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const existing = await db
      .select({
        id: users.id,
        passwordHash: users.passwordHash,
      })
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (existing.length === 0) {
      return { exists: false, hasPassword: false };
    }
    return {
      exists: true,
      hasPassword: Boolean(existing[0].passwordHash),
    };
  } catch (error) {
    console.error('Database checkEmailExists failed:', error);
    throw new Error('Failed to check email availability.', { cause: error });
  }
}

export async function registerEmailUser(params: {
  email: string;
  name: string;
  password: string;
  requestedRole?: string;
}) {
  try {
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName = params.name.trim();
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (existing.length > 0) {
      throw new Error(
        existing[0].passwordHash
          ? 'An account with this email already exists. Please log in.'
          : 'This email is already linked to Google Sign-In. Please continue with Google.',
      );
    }

    const assignedRole = await resolveAssignedRole(cleanEmail, params.requestedRole);
    const uid = `local-${crypto.randomUUID()}`;
    const passwordHash = hashPassword(params.password);

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        name: cleanName,
        passwordHash,
        role: assignedRole,
      })
      .returning();

    const createdUser = inserted[0];

    await db.insert(notifications).values({
      userId: createdUser.id,
      title: 'Welcome to SEE BEYOND',
      message: `Your account is active with the "${createdUser.role}" role. Explore Smart Reader, AI Vision, Human Assistance, and the Learning Hub.`,
      category: 'system',
      isRead: false,
    });

    await ensureSeedLessons();
    return createdUser;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('already exists') ||
        error.message.includes('Google Sign-In'))
    ) {
      throw error;
    }
    console.error('Database registerEmailUser failed:', error);
    throw new Error('Failed to create account. Please try again.', { cause: error });
  }
}

export async function loginEmailUser(params: { email: string; password: string }) {
  try {
    const cleanEmail = params.email.trim().toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (rows.length === 0) {
      throw new Error('Invalid email or password.');
    }

    const user = rows[0];
    if (!user.passwordHash) {
      throw new Error(
        'This account uses Google Sign-In. Please click "Continue with Google".',
      );
    }

    if (!verifyPassword(params.password, user.passwordHash)) {
      throw new Error('Invalid email or password.');
    }

    return user;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Invalid email') ||
        error.message.includes('Google Sign-In'))
    ) {
      throw error;
    }
    console.error('Database loginEmailUser failed:', error);
    throw new Error('Failed to sign in. Please try again.', { cause: error });
  }
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  name?: string;
  requestedRole?: string;
}) {
  try {
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName =
      params.name?.trim() ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const existingByUid = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existingByUid.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email: cleanEmail,
          name: cleanName || existingByUid[0].name,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, params.uid))
        .returning();
      return updated[0];
    }

    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);

    if (existingByEmail.length > 0) {
      const updated = await db
        .update(users)
        .set({
          uid: params.uid,
          name: cleanName || existingByEmail[0].name,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      return updated[0];
    }

    const assignedRole = await resolveAssignedRole(cleanEmail, params.requestedRole);

    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: cleanEmail,
        name: cleanName,
        role: assignedRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          name: cleanName,
          updatedAt: new Date(),
        },
      })
      .returning();

    const createdUser = inserted[0];

    await db.insert(notifications).values({
      userId: createdUser.id,
      title: 'Welcome to SEE BEYOND',
      message: `Your account is active with the "${createdUser.role}" role. Explore Smart Reader, AI Vision, Human Assistance, and the Learning Hub.`,
      category: 'system',
      isRead: false,
    });

    await ensureSeedLessons();

    return createdUser;
  } catch (error) {
    console.error('Database getOrCreateUser failed:', error);
    throw new Error('Failed to load user profile. Please try again.', {
      cause: error,
    });
  }
}

export async function ensureRoleProfile(preset: {
  uid: string;
  email: string;
  name: string;
  role: AppRole;
}) {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, preset.uid))
      .limit(1);

    if (existing.length > 0) {
      if (existing[0].role !== preset.role || existing[0].name !== preset.name) {
        const updated = await db
          .update(users)
          .set({
            name: preset.name,
            email: preset.email,
            role: preset.role,
            updatedAt: new Date(),
          })
          .where(eq(users.uid, preset.uid))
          .returning();
        return updated[0];
      }
      return existing[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: preset.uid,
        email: preset.email,
        name: preset.name,
        role: preset.role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          name: preset.name,
          email: preset.email,
          role: preset.role,
          updatedAt: new Date(),
        },
      })
      .returning();

    const createdUser = inserted[0];

    await db.insert(notifications).values({
      userId: createdUser.id,
      title: 'Welcome to SEE BEYOND',
      message: `You are exploring SEE BEYOND as "${createdUser.name}". Explore Smart Reader, AI Vision, Human Assistance, and the Learning Hub.`,
      category: 'system',
      isRead: false,
    });

    await ensureSeedLessons();
    return createdUser;
  } catch (error) {
    console.error('Database ensureRoleProfile failed:', error);
    throw new Error('Failed to initialize role profile. Please try again.', {
      cause: error,
    });
  }
}

export async function updateOwnRole(userId: number, _email: string, nextRole: string) {
  try {
    const normalized = nextRole.toLowerCase() as AppRole;
    if (!VALID_ROLES.includes(normalized)) {
      throw new Error('Invalid role specified.');
    }

    const updated = await db
      .update(users)
      .set({ role: normalized, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    return updated[0];
  } catch (error) {
    console.error('Database updateOwnRole failed:', error);
    throw new Error('Failed to update role.', { cause: error });
  }
}

export async function listHelpRequests() {
  try {
    return await db
      .select()
      .from(helpRequests)
      .orderBy(desc(helpRequests.createdAt));
  } catch (error) {
    console.error('Database listHelpRequests failed:', error);
    throw new Error('Failed to load help requests.', { cause: error });
  }
}

export async function createHelpRequest(params: {
  category: string;
  title: string;
  details: string;
  requesterId: number;
  requesterName: string;
}) {
  try {
    const code = `REQ-${Math.floor(100 + Math.random() * 900)}-${Date.now()
      .toString()
      .slice(-3)}`;

    const inserted = await db
      .insert(helpRequests)
      .values({
        code,
        category: params.category.trim() || 'Document & Labels',
        title: params.title.trim(),
        details: params.details.trim(),
        status: 'Pending',
        requesterId: params.requesterId,
        requesterName: params.requesterName,
        volunteerName: 'Unassigned',
        note: `Submitted by ${params.requesterName}. Waiting for an available volunteer.`,
      })
      .returning();

    const created = inserted[0];

    await db.insert(notifications).values({
      userId: params.requesterId,
      title: `Help Request ${created.code} Submitted`,
      message: `Your request "${created.title}" is now live for volunteers.`,
      category: 'assistance',
    });

    const volunteers = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'volunteer'));

    if (volunteers.length > 0) {
      await db.insert(notifications).values(
        volunteers.map((v) => ({
          userId: v.id,
          title: `New Assistance Request (${created.code})`,
          message: `${params.requesterName} needs help with: ${created.title}`,
          category: 'assistance',
        })),
      );
    }

    return created;
  } catch (error) {
    console.error('Database createHelpRequest failed:', error);
    throw new Error('Failed to submit help request.', { cause: error });
  }
}

export async function updateHelpRequestStatus(params: {
  requestId: number;
  nextStatus: 'Pending' | 'Accepted' | 'Completed';
  actorId: number;
  actorName: string;
  actorRole: AppRole;
}) {
  try {
    const existingRows = await db
      .select()
      .from(helpRequests)
      .where(eq(helpRequests.id, params.requestId))
      .limit(1);

    if (existingRows.length === 0) {
      return null;
    }

    const existing = existingRows[0];

    if (params.nextStatus === 'Accepted') {
      if (params.actorRole !== 'volunteer' && params.actorRole !== 'admin') {
        throw new Error('Only volunteers or administrators can accept requests.');
      }
    } else if (params.nextStatus === 'Completed') {
      const canComplete =
        params.actorRole === 'admin' ||
        existing.requesterId === params.actorId ||
        existing.volunteerId === params.actorId ||
        params.actorRole === 'volunteer';
      if (!canComplete) {
        throw new Error('You do not have permission to complete this request.');
      }
    } else if (params.nextStatus === 'Pending') {
      if (params.actorRole !== 'admin' && existing.requesterId !== params.actorId) {
        throw new Error('Only the requester or an administrator can reopen a request.');
      }
    }

    const volunteerId =
      params.nextStatus === 'Accepted'
        ? params.actorId
        : params.nextStatus === 'Pending'
          ? null
          : existing.volunteerId;

    const volunteerName =
      params.nextStatus === 'Accepted'
        ? params.actorName
        : params.nextStatus === 'Pending'
          ? 'Unassigned'
          : existing.volunteerName;

    const note =
      params.nextStatus === 'Completed'
        ? `Session completed by ${params.actorName}.`
        : params.nextStatus === 'Accepted'
          ? `${params.actorName} connected and ready to assist.`
          : 'Request moved back to pending queue.';

    const updated = await db
      .update(helpRequests)
      .set({
        status: params.nextStatus,
        volunteerId,
        volunteerName,
        note,
        updatedAt: new Date(),
      })
      .where(eq(helpRequests.id, params.requestId))
      .returning();

    const result = updated[0];

    await db.insert(notifications).values({
      userId: existing.requesterId,
      title: `Request ${existing.code}: ${params.nextStatus}`,
      message:
        params.nextStatus === 'Accepted'
          ? `Volunteer ${params.actorName} accepted "${existing.title}".`
          : `Your help request "${existing.title}" is now ${params.nextStatus}.`,
      category: 'assistance',
    });

    return result;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Only ') || error.message.includes('permission'))
    ) {
      throw error;
    }
    console.error('Database updateHelpRequestStatus failed:', error);
    throw new Error('Failed to update help request.', { cause: error });
  }
}

export async function listLessonsWithProgress(userId: number) {
  try {
    await ensureSeedLessons();
    const allLessons = await db.select().from(lessons).orderBy(lessons.id);
    const progressRows = await db
      .select()
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, userId));

    const progressMap = new Map(progressRows.map((p) => [p.lessonId, p]));

    return allLessons.map((lesson) => {
      const prog = progressMap.get(lesson.id);
      return {
        ...lesson,
        completed: Boolean(prog?.completed),
        selectedOption: prog?.selectedOption ?? null,
      };
    });
  } catch (error) {
    console.error('Database listLessonsWithProgress failed:', error);
    throw new Error('Failed to load Learning Hub lessons.', { cause: error });
  }
}

export async function createLesson(params: {
  title: string;
  level: string;
  duration?: string;
  summary: string;
  question?: string;
  options?: string[];
  correctIndex?: number;
  trainerId: number;
}) {
  try {
    const code = `CRS-${Date.now().toString().slice(-4)}`;
    const cleanOptions =
      Array.isArray(params.options) && params.options.length >= 2
        ? params.options.map((o) => o.trim()).filter(Boolean)
        : [
            'Independent learning and accessible understanding',
            'Skipping audio and visual clarity',
            'None of the above',
          ];

    const inserted = await db
      .insert(lessons)
      .values({
        code,
        title: params.title.trim(),
        level: params.level.trim() || 'Beginner · Audio Guide',
        duration: params.duration?.trim() || '5 min listen',
        summary: params.summary.trim(),
        question:
          params.question?.trim() || 'What is the main focus of this lesson?',
        options: cleanOptions,
        correctIndex:
          typeof params.correctIndex === 'number' &&
          params.correctIndex >= 0 &&
          params.correctIndex < cleanOptions.length
            ? params.correctIndex
            : 0,
        trainerId: params.trainerId,
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database createLesson failed:', error);
    throw new Error('Failed to publish lesson.', { cause: error });
  }
}

export async function deleteLesson(lessonId: number) {
  try {
    const deleted = await db
      .delete(lessons)
      .where(eq(lessons.id, lessonId))
      .returning();
    return deleted[0] ?? null;
  } catch (error) {
    console.error('Database deleteLesson failed:', error);
    throw new Error('Failed to delete lesson.', { cause: error });
  }
}

export async function recordLessonCompletion(params: {
  userId: number;
  lessonId: number;
  selectedOption: number;
  isCorrect: boolean;
}) {
  try {
    const existing = await db
      .select()
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.userId, params.userId),
          eq(lessonProgress.lessonId, params.lessonId),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(lessonProgress)
        .set({
          completed: params.isCorrect || existing[0].completed,
          selectedOption: params.selectedOption,
          completedAt: new Date(),
        })
        .where(eq(lessonProgress.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(lessonProgress)
      .values({
        userId: params.userId,
        lessonId: params.lessonId,
        completed: params.isCorrect,
        selectedOption: params.selectedOption,
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database recordLessonCompletion failed:', error);
    throw new Error('Failed to save quiz progress.', { cause: error });
  }
}

export async function listUserNotifications(userId: number) {
  try {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  } catch (error) {
    console.error('Database listUserNotifications failed:', error);
    throw new Error('Failed to load notifications.', { cause: error });
  }
}

export async function markNotificationRead(userId: number, notificationId: number) {
  try {
    const updated = await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, userId),
        ),
      )
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database markNotificationRead failed:', error);
    throw new Error('Failed to update notification.', { cause: error });
  }
}

export async function markAllNotificationsRead(userId: number) {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));
  } catch (error) {
    console.error('Database markAllNotificationsRead failed:', error);
    throw new Error('Failed to mark notifications as read.', { cause: error });
  }
}

export async function saveAiHistory(params: {
  userId: number;
  tool: 'smart_reader' | 'ai_vision';
  fileName: string;
  outputText: string;
}) {
  try {
    const inserted = await db
      .insert(aiHistory)
      .values({
        userId: params.userId,
        tool: params.tool,
        fileName: params.fileName,
        outputText: params.outputText,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database saveAiHistory failed:', error);
    return null;
  }
}

export async function listAiHistory(userId: number, tool?: 'smart_reader' | 'ai_vision') {
  try {
    const whereClause = tool
      ? and(eq(aiHistory.userId, userId), eq(aiHistory.tool, tool))
      : eq(aiHistory.userId, userId);

    return await db
      .select()
      .from(aiHistory)
      .where(whereClause)
      .orderBy(desc(aiHistory.createdAt))
      .limit(10);
  } catch (error) {
    console.error('Database listAiHistory failed:', error);
    throw new Error('Failed to load scan history.', { cause: error });
  }
}

export async function getAdminOverview() {
  try {
    const allUsers = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));

    const [{ count: requestsCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(helpRequests);

    const [{ count: pendingCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(helpRequests)
      .where(eq(helpRequests.status, 'Pending'));

    const [{ count: lessonsCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(lessons);

    return {
      users: allUsers,
      stats: {
        totalUsers: allUsers.length,
        totalRequests: requestsCount,
        pendingRequests: pendingCount,
        totalLessons: lessonsCount,
      },
    };
  } catch (error) {
    console.error('Database getAdminOverview failed:', error);
    throw new Error('Failed to load admin overview.', { cause: error });
  }
}

export async function adminUpdateUserRole(targetUserId: number, nextRole: string) {
  try {
    const normalized = nextRole.toLowerCase() as AppRole;
    if (!VALID_ROLES.includes(normalized)) {
      throw new Error('Invalid role value.');
    }

    const updated = await db
      .update(users)
      .set({ role: normalized, updatedAt: new Date() })
      .where(eq(users.id, targetUserId))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      });

    if (updated.length > 0) {
      await db.insert(notifications).values({
        userId: updated[0].id,
        title: 'Account Role Updated',
        message: `An administrator updated your SEE BEYOND role to "${normalized}".`,
        category: 'system',
      });
    }

    return updated[0] ?? null;
  } catch (error) {
    console.error('Database adminUpdateUserRole failed:', error);
    throw new Error('Failed to update user role.', { cause: error });
  }
}
