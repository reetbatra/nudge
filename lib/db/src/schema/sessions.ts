import { pgTable, text, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const sessionsTable = pgTable("sessions", {
  id: text("id").primaryKey(),
  kitCount: integer("kit_count").notNull().default(0),
  isSubscribed: boolean("is_subscribed").notNull().default(false),
  trialEndAt: timestamp("trial_end_at"),
  dodoSubscriptionId: text("dodo_subscription_id"),
  userEmail: text("user_email"),
  momentumPoints: integer("momentum_points").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertSessionSchema = createInsertSchema(sessionsTable).omit({
  createdAt: true,
  updatedAt: true,
});

export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Session = typeof sessionsTable.$inferSelect;
