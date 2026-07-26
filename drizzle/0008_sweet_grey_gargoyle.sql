CREATE TABLE `round_reviews` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room_id` text NOT NULL,
	`round_id` integer NOT NULL,
	`reviewer_player_id` text NOT NULL,
	`target_player_id` text NOT NULL,
	`success` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `round_reviews_round_reviewer_unique` ON `round_reviews` (`round_id`,`reviewer_player_id`);--> statement-breakpoint
CREATE TABLE `word_chain_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`room_id` text NOT NULL,
	`round_id` integer NOT NULL,
	`sequence_no` integer NOT NULL,
	`player_id` text NOT NULL,
	`word` text NOT NULL,
	`elapsed_ms` integer NOT NULL,
	`timed_out` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `word_chain_entries_round_sequence_unique` ON `word_chain_entries` (`round_id`,`sequence_no`);