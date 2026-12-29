DROP TABLE entries;
--> statement-breakpoint
DROP TABLE entry_details;
--> statement-breakpoint
CREATE TABLE matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  opponent TEXT NOT NULL,
  ag_home INTEGER NOT NULL DEFAULT 1,
  starts_at INTEGER NOT NULL,
  stage TEXT NOT NULL DEFAULT '',
  score_ag INTEGER,
  score_opp INTEGER
);
