CREATE TABLE `user_preferences` (
	`user_id` text NOT NULL,
	`pref_key` text NOT NULL,
	`value` text NOT NULL,
	PRIMARY KEY(`user_id`, `pref_key`)
);
