-- =============================================================================
-- SETU SMART ERP — Phase 2.1 Database Architecture
-- Migration 001: Extensions, Custom Enum Types, and Core Trigger Helpers
-- Target Project ID: ogmjtqrykxpqcpaylqjo
-- IMPORTANT: Run manually in Supabase SQL Editor. Do NOT include secret keys.
-- =============================================================================

-- Required extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- Domain Enum Types (aligned with src/types/erp.ts)
-- -----------------------------------------------------------------------------

DO $$ BEGIN
  CREATE TYPE public.employee_role AS ENUM (
    'Owner',
    'Admin',
    'Senior Operator',
    'Operator',
    'Accountant'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.customer_category AS ENUM (
    'Individual',
    'Student',
    'Farmer',
    'Business',
    'Senior Citizen'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.kyc_status AS ENUM (
    'Verified',
    'Partial',
    'Pending'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.document_type AS ENUM (
    'Aadhaar Card',
    'PAN Card',
    'Ration Card',
    'Passport Photo',
    'Signature',
    'School LC / Bonafide',
    'Income Proof',
    'Bank Passbook',
    'Land Record (7/12)',
    'Electricity Bill',
    'Caste / Old Certificate',
    'Birth / Death Proof',
    'Business Registration',
    'Other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.document_status AS ENUM (
    'Verified',
    'Pending Verification',
    'Expired',
    'Rejected'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.doc_upload_state AS ENUM (
    'uploaded',
    'pending-upload',
    'archived'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.service_category AS ENUM (
    'Certificates',
    'Identity & KYC',
    'Revenue & Land',
    'Licenses & Permits',
    'Welfare Schemes',
    'Tax & Filing'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.application_status AS ENUM (
    'New',
    'Docs Pending',
    'Submitted',
    'In Process',
    'Ready',
    'Delivered',
    'On Hold',
    'Rejected'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.application_priority AS ENUM (
    'Normal',
    'Urgent'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_mode AS ENUM (
    'Cash',
    'Google Pay',
    'PhonePe',
    'Other UPI'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.upi_app AS ENUM (
    'Google Pay',
    'PhonePe',
    'Other UPI'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_entry_type AS ENUM (
    'Payment',
    'Reversal',
    'Adjustment'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.reconciliation_status AS ENUM (
    'Matched',
    'Unmatched',
    'Disputed',
    'Not Applicable'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.cash_entry_type AS ENUM (
    'Opening Float',
    'Customer Receipt',
    'Expense',
    'Bank Deposit',
    'Reversal Refund',
    'Adjustment',
    'Owner Withdrawal'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.expense_category AS ENUM (
    'Rent',
    'Electricity',
    'Internet',
    'Printing & Stationery',
    'Portal Wallet Top-up',
    'Staff Salary',
    'Refreshments',
    'Maintenance',
    'Other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.expense_mode AS ENUM (
    'Cash',
    'Google Pay',
    'PhonePe',
    'Other UPI',
    'Bank Transfer'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.expense_entry_type AS ENUM (
    'Expense',
    'Reversal'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.daily_closing_status AS ENUM (
    'Closed',
    'Closed with Variance',
    'Reopened'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notification_type AS ENUM (
    'Follow-up Due',
    'Overdue Application',
    'Pending Due',
    'UPI Discrepancy',
    'Daily Closing',
    'Document Alert',
    'System / Automation'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notification_severity AS ENUM (
    'info',
    'warning',
    'critical',
    'success'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.audit_action AS ENUM (
    'CREATE',
    'UPDATE',
    'STATUS_CHANGE',
    'PAYMENT_RECORDED',
    'REVERSAL_CREATED',
    'ADJUSTMENT_CREATED',
    'RECONCILE_MATCH',
    'RECONCILE_DISPUTE',
    'DAY_CLOSED',
    'DAY_REOPENED',
    'DOC_UPLOADED',
    'DOC_VERIFIED',
    'SETTINGS_UPDATED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.audit_entity_type AS ENUM (
    'Customer',
    'Application',
    'Payment',
    'CashBook',
    'Expense',
    'UPI',
    'Document',
    'Service',
    'Employee',
    'DailyClosing',
    'Receipt',
    'Settings'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- Shared Trigger Helpers
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := timezone('utc', now());
  RETURN NEW;
END;
$$;

-- Enforces immutable financial and audit tables (no silent DELETE allowed)
CREATE OR REPLACE FUNCTION public.prevent_row_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Deletion from % is forbidden. Use reversal or adjustment records instead.', TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;

-- Normalizes UTR references safely (uppercase, no whitespace)
CREATE OR REPLACE FUNCTION public.normalize_utr(p_utr TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT NULLIF(regexp_replace(upper(btrim(COALESCE(p_utr, ''))), '\s+', '', 'g'), '');
$$;
