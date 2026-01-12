-- Simple version: Just add status column to financial_records table
-- Run this SQL in your Supabase SQL Editor

-- Add status column if it doesn't exist
ALTER TABLE financial_records 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';

-- Add check constraint if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'financial_records_status_check'
  ) THEN
    ALTER TABLE financial_records 
    ADD CONSTRAINT financial_records_status_check 
    CHECK (status IN ('paid', 'pending'));
  END IF;
END $$;

-- Set default status for all existing records that don't have one
UPDATE financial_records 
SET status = 'pending' 
WHERE status IS NULL OR status = '';

-- Create index for status
CREATE INDEX IF NOT EXISTS idx_financial_records_status ON financial_records(status);

