CREATE TABLE `standings_snapshot` (
	`id` integer PRIMARY KEY NOT NULL,
	`league_id` text NOT NULL,
	`stage` text NOT NULL DEFAULT '',
	`payload` text NOT NULL,
	`updated_at` integer NOT NULL
);
