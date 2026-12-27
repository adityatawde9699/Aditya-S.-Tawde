CREATE TABLE "site_intro" (
	"id" serial PRIMARY KEY NOT NULL,
	"hero" text DEFAULT '' NOT NULL,
	"focus" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"work_subtitle" varchar(200) DEFAULT '' NOT NULL,
	"work_statement" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_habits" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" varchar(100) NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"order" integer DEFAULT 0 NOT NULL,
	"is_visible" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
-- The wording already on the site, moved here from the code.
INSERT INTO "site_intro" ("hero", "focus", "work_subtitle", "work_statement") VALUES ('I’m a B.Tech AI & Data Science student at JNEC, MGM University. I build LLM applications, retrieval-augmented generation systems, and supervised machine-learning projects with working interfaces.', '["Generative AI", "RAG / LLMs", "NLP classification", "Machine learning", "Full-stack apps"]', 'Four habits behind every project', 'From a model in a notebook to software someone can use.');
--> statement-breakpoint
INSERT INTO "work_habits" ("title", "detail", "order") VALUES
  ('Build systems', 'Think in data flows, boundaries, and failure modes. The interface is one part of the system.', 1),
  ('Evaluate the method', 'Compare baselines, use cross-validation, and report held-out results with their dataset context.', 2),
  ('Engineer for constraints', 'Design around memory, compute, connectivity, and privacy. Constraints shape the architecture.', 3),
  ('Ship → measure → iterate', 'Make it work, inspect its behavior, and improve it with evidence.', 4);
