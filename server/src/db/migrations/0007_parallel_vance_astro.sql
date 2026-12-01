ALTER TABLE `motorcycles` RENAME TO `equipment`;--> statement-breakpoint
ALTER TABLE `user_motorcycles` RENAME TO `user_equipment`;--> statement-breakpoint
ALTER TABLE `km_history` RENAME TO `usage_history`;--> statement-breakpoint
ALTER TABLE `user_equipment` RENAME COLUMN "motorcycle_id" TO "equipment_id";--> statement-breakpoint
ALTER TABLE `user_equipment` RENAME COLUMN "current_km" TO "current_value";--> statement-breakpoint
ALTER TABLE `usage_history` RENAME COLUMN "user_motorcycle_id" TO "user_equipment_id";--> statement-breakpoint
ALTER TABLE `usage_history` RENAME COLUMN "km" TO "value";--> statement-breakpoint
ALTER TABLE `custom_intervals` RENAME COLUMN "motorcycle_id" TO "equipment_id";--> statement-breakpoint
ALTER TABLE `custom_intervals` RENAME COLUMN "interval_km" TO "interval_value";--> statement-breakpoint
ALTER TABLE `interval_overrides` RENAME COLUMN "user_motorcycle_id" TO "user_equipment_id";--> statement-breakpoint
ALTER TABLE `interval_overrides` RENAME COLUMN "custom_km" TO "custom_value";--> statement-breakpoint
ALTER TABLE `tickets` RENAME COLUMN "user_motorcycle_id" TO "user_equipment_id";--> statement-breakpoint
ALTER TABLE `tickets` RENAME COLUMN "target_km" TO "target_value";--> statement-breakpoint
ALTER TABLE `tickets` RENAME COLUMN "done_km" TO "done_value";
