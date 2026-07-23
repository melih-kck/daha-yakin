CREATE TABLE `custom_cards` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room_id` text NOT NULL,
	`created_by_player_id` text NOT NULL,
	`kind` text NOT NULL,
	`prompt` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE `players` ADD `resume_token` text;--> statement-breakpoint
CREATE UNIQUE INDEX `players_resume_token_unique` ON `players` (`resume_token`);--> statement-breakpoint
ALTER TABLE `rooms` ADD `custom_pack_name` text DEFAULT 'Bizim Gizli Paketimiz' NOT NULL;