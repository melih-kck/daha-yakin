CREATE TABLE `joker_uses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room_id` text NOT NULL,
	`player_id` text NOT NULL,
	`game_start_round` integer NOT NULL,
	`joker_type` text NOT NULL,
	`round_id` integer,
	`payload_json` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `joker_uses_match_player_type_unique` ON `joker_uses` (`room_id`,`player_id`,`game_start_round`,`joker_type`);--> statement-breakpoint
ALTER TABLE `rooms` ADD `night_pack` text DEFAULT 'surpriz' NOT NULL;--> statement-breakpoint
ALTER TABLE `rooms` ADD `pending_rematch_mode` text;--> statement-breakpoint
ALTER TABLE `rooms` ADD `pending_rematch_requested_by` text;