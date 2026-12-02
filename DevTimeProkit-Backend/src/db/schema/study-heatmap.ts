import { pgTable, uuid, timestamp, numeric } from 'drizzle-orm/pg-core';
import { users } from './users';
import { relations } from 'drizzle-orm';

export const studyHeatmap = pgTable('study_heatmap', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  date: timestamp('date').notNull(),
  timeSpent: numeric('time_spent').notNull(), // 해당 날짜의 총 공부 시간(시간 단위)
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

export const heatmapRelations = relations(studyHeatmap, ({ one }) => ({
  user: one(users, {
    fields: [studyHeatmap.userId],
    references: [users.id]
  })
})); 