import { pgTable, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const jobsTable = pgTable("jobs", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  rawInput: text("raw_input"),
  sourcePlatform: text("source_platform"),
  sentBy: text("sent_by"),
  senderContext: text("sender_context"),
  company: text("company").notNull(),
  role: text("role").notNull(),
  actionType: text("action_type").notNull().default("apply"),
  contactPerson: text("contact_person"),
  coldOutreach: text("cold_outreach").notNull().default(""),
  referralAsk: text("referral_ask"),
  resumeTodo: text("resume_todo").notNull().default(""),
  followUpDate: timestamp("follow_up_date").notNull().defaultNow(),
  followUpEmail: text("follow_up_email"),
  emailSentAt: timestamp("email_sent_at"),
  status: text("status").notNull().default("new"),
  referralStatus: text("referral_status"),
  isArchived: boolean("is_archived").notNull().default(false),
  archiveReason: text("archive_reason"),
  archiveNote: text("archive_note"),
  isDemo: boolean("is_demo").notNull().default(false),
  isPublic: boolean("is_public").notNull().default(false),
  jobTrack: text("job_track").notNull().default("other"),
  snoozedUntil: timestamp("snoozed_until"),
  jobUrl: text("job_url"),
  referralDone: boolean("referral_done").notNull().default(false),
  referralNote: text("referral_note"),
  resumeDone: boolean("resume_done").notNull().default(false),
  appliedAt: timestamp("applied_at"),
});

export const insertJobSchema = createInsertSchema(jobsTable).omit({
  createdAt: true,
});

export type InsertJob = z.infer<typeof insertJobSchema>;
export type Job = typeof jobsTable.$inferSelect;
