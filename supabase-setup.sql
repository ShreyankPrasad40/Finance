-- Financial Dashboard Database Setup
-- Run this SQL in your Supabase SQL Editor

-- Create financial_records table
CREATE TABLE IF NOT EXISTS financial_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('invoice', 'expense')),
  title TEXT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  description TEXT,
  date DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Enable Row Level Security
ALTER TABLE financial_records ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (for re-running this script)
DROP POLICY IF EXISTS "Users can view their own records" ON financial_records;
DROP POLICY IF EXISTS "Users can insert their own records" ON financial_records;
DROP POLICY IF EXISTS "Users can update their own records" ON financial_records;
DROP POLICY IF EXISTS "Users can delete their own records" ON financial_records;

-- Create policy to allow users to view their own records
CREATE POLICY "Users can view their own records"
  ON financial_records FOR SELECT
  USING (auth.uid() = user_id);

-- Create policy to allow users to insert their own records
CREATE POLICY "Users can insert their own records"
  ON financial_records FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Create policy to allow users to update their own records
CREATE POLICY "Users can update their own records"
  ON financial_records FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create policy to allow users to delete their own records
CREATE POLICY "Users can delete their own records"
  ON financial_records FOR DELETE
  USING (auth.uid() = user_id);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_financial_records_user_id ON financial_records(user_id);
CREATE INDEX IF NOT EXISTS idx_financial_records_date ON financial_records(date);
CREATE INDEX IF NOT EXISTS idx_financial_records_type ON financial_records(type);

