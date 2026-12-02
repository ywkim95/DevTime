import { pgTable, uuid, integer } from 'drizzle-orm/pg-core';
import { profiles } from './profiles';
import { techStacks } from './tech-stacks';
import { relations } from 'drizzle-orm';

export const profileTechStacks = pgTable('profile_tech_stacks', {
  id: uuid('id').primaryKey().defaultRandom(),
  profileId: uuid('profile_id').references(() => profiles.id).notNull(),
  techStackId: integer('tech_stack_id').references(() => techStacks.id).notNull()
});

export const profileTechStacksRelations = relations(profileTechStacks, ({ one }) => ({
  profile: one(profiles, {
    fields: [profileTechStacks.profileId],
    references: [profiles.id]
  }),
  techStack: one(techStacks, {
    fields: [profileTechStacks.techStackId],
    references: [techStacks.id]
  })
})); 