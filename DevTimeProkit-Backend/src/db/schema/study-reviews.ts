import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core';
import { timers } from './timers';

export const studyReviews = pgTable('study_reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  timerId: uuid('timer_id').references(() => timers.id).notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow()
}); 