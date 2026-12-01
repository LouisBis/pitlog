ALTER TABLE `equipment` ADD `equipment_type` text DEFAULT 'motorcycle' NOT NULL;--> statement-breakpoint
ALTER TABLE `user_equipment` ADD `unit` text DEFAULT 'km' NOT NULL;