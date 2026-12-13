import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const accounts = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  institution: text('institution').notNull(),
  kind: text('kind').notNull(),
  currency: text('currency').notNull(),
  openingMinor: integer('opening_minor').notNull(),
  createdAt: text('created_at').notNull(),
});
export const journal = sqliteTable('journal', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  currency: text('currency').notNull(),
  amountMinor: integer('amount_minor').notNull(),
  sourceId: text('source_id'),
  destinationId: text('destination_id'),
  category: text('category').notNull(),
  description: text('description').notNull(),
  occurredOn: text('occurred_on').notNull(),
  reference: text('reference').notNull(),
  createdAt: text('created_at').notNull(),
});
export const auditEvents = sqliteTable('audit_events', {
  id: text('id').primaryKey(),
  entity: text('entity').notNull(),
  entityId: text('entity_id').notNull(),
  action: text('action').notNull(),
  newValue: text('new_value').notNull(),
  createdAt: text('created_at').notNull(),
});
