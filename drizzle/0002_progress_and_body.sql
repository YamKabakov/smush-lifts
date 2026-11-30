CREATE TABLE `body_metrics` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`value` real NOT NULL,
	`measured_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `body_metrics_kind` ON `body_metrics` (`kind`,`measured_at`);--> statement-breakpoint
CREATE TABLE `progress_photos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`taken_at` integer NOT NULL,
	`pose` text NOT NULL,
	`file` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `workouts` ADD `yam_note` text;