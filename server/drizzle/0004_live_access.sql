ALTER TABLE "projects" ADD COLUMN "live_access" varchar(10) DEFAULT 'open' NOT NULL;--> statement-breakpoint
-- Ledger needs an account. NeuroX's sign-in page cannot reach its server; its link is kept, only hidden.
UPDATE "projects" SET "live_access" = 'sign-in' WHERE "slug" = 'ledger';
--> statement-breakpoint
UPDATE "projects" SET "live_access" = 'hidden' WHERE "slug" = 'neurox';
