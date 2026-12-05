-- Add optional scheduled_time_slot and payment_method columns to orders
ALTER TABLE orders ADD COLUMN scheduled_time_slot TEXT;
ALTER TABLE orders ADD COLUMN payment_method TEXT;
