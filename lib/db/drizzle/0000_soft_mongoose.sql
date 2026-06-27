CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"kit_count" integer DEFAULT 0 NOT NULL,
	"is_subscribed" boolean DEFAULT false NOT NULL,
	"trial_end_at" timestamp,
	"dodo_subscription_id" text,
	"user_email" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"raw_input" text,
	"source_platform" text,
	"sent_by" text,
	"sender_context" text,
	"company" text NOT NULL,
	"role" text NOT NULL,
	"action_type" text DEFAULT 'apply' NOT NULL,
	"contact_person" text,
	"cold_outreach" text DEFAULT '' NOT NULL,
	"referral_ask" text,
	"resume_todo" text DEFAULT '' NOT NULL,
	"follow_up_date" timestamp DEFAULT now() NOT NULL,
	"follow_up_email" text,
	"email_sent_at" timestamp,
	"status" text DEFAULT 'new' NOT NULL,
	"referral_status" text,
	"is_archived" boolean DEFAULT false NOT NULL,
	"archive_reason" text,
	"archive_note" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL
);
