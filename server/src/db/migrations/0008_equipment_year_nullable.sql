PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_equipment` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`brand` text NOT NULL,
	`model` text NOT NULL,
	`year` integer,
	`is_custom` integer DEFAULT false NOT NULL,
	`catalog_slug` text
);
--> statement-breakpoint
INSERT INTO `__new_equipment`("id", "brand", "model", "year", "is_custom", "catalog_slug") SELECT "id", "brand", "model", "year", "is_custom", "catalog_slug" FROM `equipment`;--> statement-breakpoint
DROP TABLE `equipment`;--> statement-breakpoint
ALTER TABLE `__new_equipment` RENAME TO `equipment`;--> statement-breakpoint
PRAGMA foreign_keys=ON;
