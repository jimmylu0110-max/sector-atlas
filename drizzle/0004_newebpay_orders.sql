CREATE TABLE IF NOT EXISTS `payment_orders` (
	`order_no` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`provider` text NOT NULL,
	`mode` text NOT NULL,
	`status` text NOT NULL,
	`first_amount` integer NOT NULL,
	`renewal_amount` integer NOT NULL,
	`period_point` text NOT NULL,
	`period_no` text,
	`alter_status` text DEFAULT 'none' NOT NULL,
	`alter_attempts` integer DEFAULT 0 NOT NULL,
	`last_error` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `payment_orders_user` ON `payment_orders` (`user_id`,`created_at`);
