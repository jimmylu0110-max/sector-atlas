CREATE TABLE `weighted_ranking_state` (
	`id` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`cursor` integer DEFAULT 0 NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`lease_token` text,
	`lease_until` integer DEFAULT 0 NOT NULL,
	`updated_at` text
);
