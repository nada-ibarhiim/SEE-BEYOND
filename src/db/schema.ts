import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('user'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const helpRequests = pgTable('help_requests', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  details: text('details').notNull(),
  status: text('status').notNull().default('Pending'),
  note: text('note'),
  requesterId: integer('requester_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  requesterName: text('requester_name').notNull(),
  volunteerId: integer('volunteer_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  volunteerName: text('volunteer_name').notNull().default('Unassigned'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const lessons = pgTable('lessons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  level: text('level').notNull(),
  duration: text('duration').notNull().default('5 min listen'),
  summary: text('summary').notNull(),
  question: text('question').notNull(),
  options: jsonb('options').$type<string[]>().notNull(),
  correctIndex: integer('correct_index').notNull().default(0),
  trainerId: integer('trainer_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const lessonProgress = pgTable('lesson_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  lessonId: integer('lesson_id')
    .references(() => lessons.id, { onDelete: 'cascade' })
    .notNull(),
  completed: boolean('completed').notNull().default(false),
  selectedOption: integer('selected_option'),
  completedAt: timestamp('completed_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('system'),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiHistory = pgTable('ai_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tool: text('tool').notNull(),
  fileName: text('file_name').notNull(),
  outputText: text('output_text').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  requestsCreated: many(helpRequests, { relationName: 'requester' }),
  requestsAccepted: many(helpRequests, { relationName: 'volunteer' }),
  lessonsCreated: many(lessons),
  lessonProgress: many(lessonProgress),
  notifications: many(notifications),
  aiHistory: many(aiHistory),
}));

export const helpRequestsRelations = relations(helpRequests, ({ one }) => ({
  requester: one(users, {
    fields: [helpRequests.requesterId],
    references: [users.id],
    relationName: 'requester',
  }),
  volunteer: one(users, {
    fields: [helpRequests.volunteerId],
    references: [users.id],
    relationName: 'volunteer',
  }),
}));

export const lessonsRelations = relations(lessons, ({ one, many }) => ({
  trainer: one(users, {
    fields: [lessons.trainerId],
    references: [users.id],
  }),
  progress: many(lessonProgress),
}));
