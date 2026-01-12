-- Add status field to financial_records table
-- Run this SQL in your Supabase SQL Editor
-- Make sure you've run supabase-setup.sql first to create the financial_records table

-- Add status column if it doesn't exist
ALTER TABLE financial_records 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending' CHECK (status IN ('paid', 'pending'));

-- Update existing records: mark expenses as paid, invoices as pending
-- This will only work if the 'type' column exists
DO $$
BEGIN
  -- Check if the type column exists
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'financial_records' 
    AND column_name = 'type'
  ) THEN
    -- Update expenses to paid
    UPDATE financial_records 
    SET status = 'paid' 
    WHERE financial_records.type = 'expense' 
    AND (financial_records.status IS NULL OR financial_records.status = '');

    -- Update invoices to pending
    UPDATE financial_records 
    SET status = 'pending' 
    WHERE financial_records.type = 'invoice' 
    AND (financial_records.status IS NULL OR financial_records.status = '');
  ELSE
    -- If type column doesn't exist, just set all to pending
    UPDATE financial_records 
    SET status = 'pending' 
    WHERE status IS NULL OR status = '';
  END IF;
END $$;

-- Create index for status
CREATE INDEX IF NOT EXISTS idx_financial_records_status ON financial_records(status);

