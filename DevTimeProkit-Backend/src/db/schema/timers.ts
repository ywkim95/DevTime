import { pgTable, uuid, timestamp, boolean, jsonb, numeric, integer, text } from 'drizzle-orm/pg-core';
import { goals } from './goals';
import { users } from './users';
import { relations } from 'drizzle-orm';

export const timers = pgTable('timers', {
  id: uuid('id').primaryKey().defaultRandom(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  goalId: uuid('goal_id').references(() => goals.id, { onDelete: 'cascade' }).notNull(),
  startTime: timestamp('start_time').notNull(),
  endTime: timestamp('end_time'),
  lastUpdateTime: timestamp('last_update_time'),
  isActive: boolean('is_active').default(true).notNull(),
  splitTimes: jsonb('split_times').default('[]').notNull(),
  totalTime: integer('total_time').default(0).notNull()
});

// 히트맵을 위한 새로운 테이블
export const studyHeatmap = pgTable('study_heatmap', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  date: timestamp('date').notNull(),
  timeSpent: numeric('time_spent').notNull(), // 해당 날짜의 총 공부 시간(시간 단위)
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const studyReviews = pgTable('study_reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  timerId: uuid('timer_id').references(() => timers.id, { onDelete: 'cascade' }).notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const timersRelations = relations(timers, ({ one }) => ({
  user: one(users, {
    fields: [timers.userId],
    references: [users.id]
  }),
  goal: one(goals, {
    fields: [timers.goalId],
    references: [goals.id]
  })
}));

export const heatmapRelations = relations(studyHeatmap, ({ one }) => ({
  user: one(users, {
    fields: [studyHeatmap.userId],
    references: [users.id]
  })
}));

export const studyReviewsRelations = relations(studyReviews, ({ one }) => ({
  timer: one(timers, {
    fields: [studyReviews.timerId],
    references: [timers.id]
  })
})); 