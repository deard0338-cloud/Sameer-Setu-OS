-- =============================================================================
-- SETU SMART ERP — Phase 2.1 Database Architecture
-- Migration 002: Normalized PostgreSQL Core Schema (All 18 ERP Modules)
-- SECURITY: Never store OTPs, plaintext full Aadhaar/PAN numbers,
--           government portal passwords, or service_role keys in any table.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Business Settings (single-row center configuration)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_settings (
  id                              BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
  is_demo_profile                 BOOLEAN NOT NULL DEFAULT TRUE,
  center_name                     TEXT NOT NULL CHECK (char_length(btrim(center_name)) >= 2),
  center_code                     TEXT NOT NULL CHECK (char_length(btrim(center_code)) >= 2),
  owner_name                      TEXT NOT NULL DEFAULT '',
  phone                           TEXT NOT NULL DEFAULT '' CHECK (phone = '' OR phone ~ '^[6-9][0-9]{9}$'),
  email                           TEXT NOT NULL DEFAULT '' CHECK (email = '' OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  address                         TEXT NOT NULL DEFAULT '',
  district                        TEXT NOT NULL DEFAULT '',
  state                           TEXT NOT NULL DEFAULT 'Maharashtra',
  pincode                         TEXT NOT NULL DEFAULT '' CHECK (pincode = '' OR pincode ~ '^[0-9]{6}$'),
  gst_or_license_no               TEXT NOT NULL DEFAULT '',
  receipt_prefix                  TEXT NOT NULL DEFAULT 'RCP-2026',
  app_prefix                      TEXT NOT NULL DEFAULT 'SETU-2026',
  receipt_footer_note             TEXT NOT NULL DEFAULT 'Government fees are remitted to respective portals. Preserve this receipt for delivery pickup.',
  -- Financial governance rules
  allow_partial_payments          BOOLEAN NOT NULL DEFAULT TRUE,
  require_utr_for_upi             BOOLEAN NOT NULL DEFAULT TRUE,
  require_reversal_reason         BOOLEAN NOT NULL DEFAULT TRUE,
  lock_closed_days                BOOLEAN NOT NULL DEFAULT TRUE,
  default_follow_up_days          INTEGER NOT NULL DEFAULT 3 CHECK (default_follow_up_days BETWEEN 1 AND 60),
  opening_cash_default            NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (opening_cash_default >= 0),
  -- Phase 3 automation preferences (no secrets/webhooks stored here)
  whatsapp_on_app_created         BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_on_ready               BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_on_due_reminder        BOOLEAN NOT NULL DEFAULT TRUE,
  email_daily_closing_summary     BOOLEAN NOT NULL DEFAULT TRUE,
  email_reversal_alert            BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by                      UUID,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 2. Employee Profiles (linked 1:1 to Supabase auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.employee_profiles (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id                    UUID UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  employee_code                   TEXT NOT NULL UNIQUE,
  full_name                       TEXT NOT NULL CHECK (char_length(btrim(full_name)) >= 2),
  email                           TEXT NOT NULL UNIQUE CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone                           TEXT NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  role                            public.employee_role NOT NULL DEFAULT 'Operator',
  active                          BOOLEAN NOT NULL DEFAULT TRUE,
  joined_at                       DATE NOT NULL DEFAULT CURRENT_DATE,
  daily_cash_limit                NUMERIC(12,2) NOT NULL DEFAULT 15000 CHECK (daily_cash_limit >= 0),
  avatar_color                    TEXT NOT NULL DEFAULT '#1d4ed8',
  -- Explicit permission flags (backed server-side by RLS + RPC checks)
  can_reverse_payments            BOOLEAN NOT NULL DEFAULT FALSE,
  can_close_day                   BOOLEAN NOT NULL DEFAULT FALSE,
  can_reopen_day                  BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit_services               BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_reports                BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_employees            BOOLEAN NOT NULL DEFAULT FALSE,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.business_settings
  DROP CONSTRAINT IF EXISTS fk_business_settings_updated_by;
ALTER TABLE public.business_settings
  ADD CONSTRAINT fk_business_settings_updated_by
  FOREIGN KEY (updated_by) REFERENCES public.employee_profiles(id) ON DELETE SET NULL;

-- -----------------------------------------------------------------------------
-- 3. Customers (masked KYC metadata only — never full Aadhaar/PAN/OTPs)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_code                   TEXT NOT NULL UNIQUE,
  full_name                       TEXT NOT NULL CHECK (char_length(btrim(full_name)) >= 2),
  mobile                          TEXT NOT NULL UNIQUE CHECK (mobile ~ '^[6-9][0-9]{9}$'),
  alt_mobile                      TEXT CHECK (alt_mobile IS NULL OR alt_mobile ~ '^[6-9][0-9]{9}$'),
  email                           TEXT CHECK (email IS NULL OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  category                        public.customer_category NOT NULL DEFAULT 'Individual',
  address                         TEXT NOT NULL CHECK (char_length(btrim(address)) >= 2),
  village_or_city                 TEXT NOT NULL CHECK (char_length(btrim(village_or_city)) >= 2),
  taluka                          TEXT NOT NULL DEFAULT '',
  pincode                         TEXT CHECK (pincode IS NULL OR pincode ~ '^[0-9]{6}$'),
  aadhaar_last4                   TEXT CHECK (aadhaar_last4 IS NULL OR aadhaar_last4 ~ '^[0-9]{4}$'),
  pan_on_file                     BOOLEAN NOT NULL DEFAULT FALSE,
  kyc_status                      public.kyc_status NOT NULL DEFAULT 'Pending',
  notes                           TEXT,
  created_by                      UUID REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 4. Services Catalog (~30 configurable Setu services)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.services (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                            TEXT NOT NULL UNIQUE CHECK (char_length(btrim(code)) >= 2),
  name                            TEXT NOT NULL CHECK (char_length(btrim(name)) >= 2),
  category                        public.service_category NOT NULL,
  govt_fee                        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (govt_fee >= 0),
  service_charge                  NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (service_charge >= 0),
  turnaround_days                 INTEGER NOT NULL DEFAULT 7 CHECK (turnaround_days BETWEEN 1 AND 180),
  portal_name                     TEXT NOT NULL DEFAULT 'Citizen Portal',
  active                          BOOLEAN NOT NULL DEFAULT TRUE,
  description                     TEXT,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 5. Service Document Requirements (normalized from services.requiredDocs[])
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_document_requirements (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id                      UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  doc_type                        public.document_type NOT NULL,
  is_mandatory                    BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order                      INTEGER NOT NULL DEFAULT 1,
  notes                           TEXT,
  UNIQUE (service_id, doc_type)
);

-- -----------------------------------------------------------------------------
-- 6. Applications (govt_fee & service_charge tracked strictly separately)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.applications (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_number                      TEXT NOT NULL UNIQUE,
  customer_id                     UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  service_id                      UUID NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  status                          public.application_status NOT NULL DEFAULT 'New',
  assigned_to                     UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  govt_fee                        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (govt_fee >= 0),
  service_charge                  NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (service_charge >= 0),
  discount                        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total_fee                       NUMERIC(12,2) GENERATED ALWAYS AS (GREATEST(0, govt_fee + service_charge - discount)) STORED,
  fee_override_reason             TEXT,
  govt_ack_number                 TEXT,
  portal_name                     TEXT NOT NULL DEFAULT 'Citizen Portal',
  submitted_date                  DATE NOT NULL DEFAULT CURRENT_DATE,
  follow_up_date                  DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_delivery_date          DATE NOT NULL DEFAULT CURRENT_DATE,
  delivered_date                  DATE,
  priority                        public.application_priority NOT NULL DEFAULT 'Normal',
  -- Per-application intake checklist snapshot (document type -> received boolean)
  docs_checklist                  JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by                      UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (discount <= govt_fee + service_charge),
  UNIQUE (id, customer_id) -- enables composite FK for document-customer integrity
);

-- -----------------------------------------------------------------------------
-- 7. Application Status History & Internal Notes (append-only)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.application_status_history (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id                  UUID NOT NULL REFERENCES public.applications(id) ON DELETE RESTRICT,
  from_status                     public.application_status,
  to_status                       public.application_status NOT NULL,
  govt_ack_number                 TEXT,
  note                            TEXT,
  changed_by                      UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  changed_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.application_notes (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id                  UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  author_id                       UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  note_text                       TEXT NOT NULL CHECK (char_length(btrim(note_text)) >= 1),
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 8. Customer Documents (Private Supabase Storage metadata only)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_documents (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id                     UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  doc_type                        public.document_type NOT NULL,
  file_name                       TEXT NOT NULL CHECK (char_length(btrim(file_name)) >= 1),
  file_size_bytes                 INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880),
  mime_type                       TEXT NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  status                          public.document_status NOT NULL DEFAULT 'Pending Verification',
  upload_state                    public.doc_upload_state NOT NULL DEFAULT 'uploaded',
  storage_bucket                  TEXT NOT NULL DEFAULT 'customer-documents' CHECK (storage_bucket = 'customer-documents'),
  storage_path                    TEXT NOT NULL UNIQUE,
  expiry_date                     DATE,
  remarks                         TEXT,
  uploaded_by                     UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  verified_by                     UUID REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  verified_at                     TIMESTAMPTZ,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (id, customer_id) -- enables composite FK for same-customer linking
);

-- -----------------------------------------------------------------------------
-- 9. Application Document Links (1 customer document -> many applications)
--    Composite FKs guarantee a document can NEVER be linked to another customer's app!
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.application_document_links (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id                     UUID NOT NULL,
  application_id                  UUID NOT NULL,
  document_id                     UUID NOT NULL,
  linked_by                       UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  linked_at                       TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (application_id, customer_id) REFERENCES public.applications(id, customer_id) ON DELETE CASCADE,
  FOREIGN KEY (document_id, customer_id) REFERENCES public.customer_documents(id, customer_id) ON DELETE RESTRICT,
  UNIQUE (application_id, document_id)
);

-- -----------------------------------------------------------------------------
-- 10. Payments (Immutable primary collection records — NO negative amounts!)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number                  TEXT NOT NULL UNIQUE,
  application_id                  UUID NOT NULL,
  customer_id                     UUID NOT NULL,
  amount                          NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  govt_fee_portion                NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (govt_fee_portion >= 0),
  service_charge_portion          NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (service_charge_portion >= 0),
  mode                            public.payment_mode NOT NULL,
  utr_reference                   TEXT,
  upi_sender_name                 TEXT,
  reconciliation_status           public.reconciliation_status NOT NULL DEFAULT 'Not Applicable',
  reconciled_at                   TIMESTAMPTZ,
  reconciled_by                   UUID REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  is_reversed                     BOOLEAN NOT NULL DEFAULT FALSE,
  reversed_at                     TIMESTAMPTZ,
  reversal_reason                 TEXT,
  remarks                         TEXT,
  collected_by                    UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  paid_date                       DATE NOT NULL DEFAULT CURRENT_DATE,
  paid_at                         TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  FOREIGN KEY (application_id, customer_id) REFERENCES public.applications(id, customer_id) ON DELETE RESTRICT,
  CHECK (amount = govt_fee_portion + service_charge_portion),
  CHECK (
    (mode = 'Cash' AND utr_reference IS NULL AND reconciliation_status = 'Not Applicable')
    OR
    (mode <> 'Cash' AND (utr_reference IS NULL OR utr_reference ~ '^[A-Z0-9]{6,22}$'))
  )
);

-- -----------------------------------------------------------------------------
-- 11. Payment Reversals & Adjustments (separate immutable correction ledger)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_reversals_adjustments (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_number                  TEXT NOT NULL UNIQUE,
  original_payment_id             UUID NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  application_id                  UUID NOT NULL REFERENCES public.applications(id) ON DELETE RESTRICT,
  customer_id                     UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  entry_type                      public.payment_entry_type NOT NULL CHECK (entry_type IN ('Reversal', 'Adjustment')),
  -- Negative for Reversal / refund adjustment; positive for additional charge adjustment
  amount_delta                    NUMERIC(12,2) NOT NULL CHECK (amount_delta <> 0),
  govt_fee_delta                  NUMERIC(12,2) NOT NULL DEFAULT 0,
  service_charge_delta            NUMERIC(12,2) NOT NULL DEFAULT 0,
  mode                            public.payment_mode NOT NULL,
  utr_reference                   TEXT CHECK (utr_reference IS NULL OR utr_reference ~ '^[A-Z0-9]{6,22}$'),
  reconciliation_status           public.reconciliation_status NOT NULL DEFAULT 'Not Applicable',
  reason                          TEXT NOT NULL CHECK (char_length(btrim(reason)) >= 5),
  recorded_by                     UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  entry_date                      DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (amount_delta = govt_fee_delta + service_charge_delta),
  CHECK (entry_type <> 'Reversal' OR amount_delta < 0)
);

-- -----------------------------------------------------------------------------
-- 12. Expenses (immutable; corrections use linked Reversal rows)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_no                      TEXT NOT NULL UNIQUE,
  expense_date                    DATE NOT NULL DEFAULT CURRENT_DATE,
  category                        public.expense_category NOT NULL,
  vendor                          TEXT NOT NULL CHECK (char_length(btrim(vendor)) >= 2),
  description                     TEXT NOT NULL CHECK (char_length(btrim(description)) >= 2),
  amount                          NUMERIC(12,2) NOT NULL CHECK (amount <> 0),
  mode                            public.expense_mode NOT NULL,
  reference_no                    TEXT,
  entry_type                      public.expense_entry_type NOT NULL DEFAULT 'Expense',
  original_expense_id             UUID REFERENCES public.expenses(id) ON DELETE RESTRICT,
  is_reversed                     BOOLEAN NOT NULL DEFAULT FALSE,
  reversal_reason                 TEXT,
  recorded_by                     UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (
    (entry_type = 'Expense' AND amount > 0 AND original_expense_id IS NULL)
    OR
    (entry_type = 'Reversal' AND amount < 0 AND original_expense_id IS NOT NULL AND char_length(btrim(COALESCE(reversal_reason, ''))) >= 5)
  )
);

-- -----------------------------------------------------------------------------
-- 13. Cash Book (immutable daily cash drawer ledger)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cash_book (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date                      DATE NOT NULL DEFAULT CURRENT_DATE,
  entry_timestamp                 TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  entry_type                      public.cash_entry_type NOT NULL,
  reference_no                    TEXT NOT NULL,
  description                     TEXT NOT NULL CHECK (char_length(btrim(description)) >= 2),
  cash_in                         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cash_in >= 0),
  cash_out                        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cash_out >= 0),
  linked_payment_id               UUID REFERENCES public.payments(id) ON DELETE RESTRICT,
  linked_adjustment_id            UUID REFERENCES public.payment_reversals_adjustments(id) ON DELETE RESTRICT,
  linked_expense_id               UUID REFERENCES public.expenses(id) ON DELETE RESTRICT,
  is_adjustment                   BOOLEAN NOT NULL DEFAULT FALSE,
  recorded_by                     UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  CHECK ((cash_in > 0 AND cash_out = 0) OR (cash_out > 0 AND cash_in = 0))
);

-- -----------------------------------------------------------------------------
-- 14. UPI Settlements (strict duplicate UTR prevention & 1:1 pairing)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.upi_settlements (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_date                 DATE NOT NULL DEFAULT CURRENT_DATE,
  app                             public.upi_app NOT NULL,
  utr_reference                   TEXT NOT NULL UNIQUE CHECK (utr_reference ~ '^[A-Z0-9]{6,22}$'),
  payer_name                      TEXT NOT NULL DEFAULT 'UPI Payer',
  amount                          NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  matched_payment_id              UUID REFERENCES public.payments(id) ON DELETE RESTRICT,
  status                          public.reconciliation_status NOT NULL DEFAULT 'Unmatched' CHECK (status IN ('Matched', 'Unmatched', 'Disputed')),
  note                            TEXT,
  imported_by                     UUID REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  matched_by                      UUID REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  matched_at                      TIMESTAMPTZ,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (
    (status = 'Matched' AND matched_payment_id IS NOT NULL)
    OR
    (status <> 'Matched')
  )
);

-- -----------------------------------------------------------------------------
-- 15. Daily Closing (immutable revision history; 1 active lock per date!)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_closing (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  closing_date                    DATE NOT NULL,
  revision                        INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  opening_cash                    NUMERIC(12,2) NOT NULL CHECK (opening_cash >= 0),
  cash_receipts                   NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cash_receipts >= 0),
  cash_refunds                    NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cash_refunds >= 0),
  cash_expenses                   NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cash_expenses >= 0),
  cash_bank_deposits              NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cash_bank_deposits >= 0),
  expected_cash                   NUMERIC(12,2) NOT NULL,
  actual_cash                     NUMERIC(12,2) NOT NULL CHECK (actual_cash >= 0),
  variance                        NUMERIC(12,2) NOT NULL,
  denominations                   JSONB NOT NULL DEFAULT '{}'::jsonb,
  upi_totals                      JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_applications_created      INTEGER NOT NULL DEFAULT 0 CHECK (total_applications_created >= 0),
  remarks                         TEXT,
  status                          public.daily_closing_status NOT NULL DEFAULT 'Closed',
  closed_by                       UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  closed_at                       TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  reopened_by                     UUID REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  reopened_at                     TIMESTAMPTZ,
  reopened_reason                 TEXT,
  UNIQUE (closing_date, revision),
  CHECK (variance = actual_cash - expected_cash),
  CHECK (variance = 0 OR char_length(btrim(COALESCE(remarks, ''))) >= 5),
  CHECK (status <> 'Reopened' OR char_length(btrim(COALESCE(reopened_reason, ''))) >= 10)
);

-- -----------------------------------------------------------------------------
-- 16. Receipts (frozen printable snapshot — never changes after issuance)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.receipts (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number                  TEXT NOT NULL UNIQUE,
  entry_type                      public.payment_entry_type NOT NULL,
  payment_id                      UUID REFERENCES public.payments(id) ON DELETE RESTRICT,
  adjustment_id                   UUID REFERENCES public.payment_reversals_adjustments(id) ON DELETE RESTRICT,
  application_id                  UUID NOT NULL REFERENCES public.applications(id) ON DELETE RESTRICT,
  customer_id                     UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  amount                          NUMERIC(12,2) NOT NULL CHECK (amount <> 0),
  govt_fee_portion                NUMERIC(12,2) NOT NULL DEFAULT 0,
  service_charge_portion          NUMERIC(12,2) NOT NULL DEFAULT 0,
  previous_paid_snapshot          NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance_after_snapshot          NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (balance_after_snapshot >= 0),
  mode                            public.payment_mode NOT NULL,
  utr_reference                   TEXT,
  center_snapshot                 JSONB NOT NULL DEFAULT '{}'::jsonb,
  customer_snapshot               JSONB NOT NULL DEFAULT '{}'::jsonb,
  service_snapshot                JSONB NOT NULL DEFAULT '{}'::jsonb,
  issued_by                       UUID NOT NULL REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  issued_at                       TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CHECK (
    (payment_id IS NOT NULL AND adjustment_id IS NULL)
    OR
    (payment_id IS NULL AND adjustment_id IS NOT NULL)
  )
);

-- -----------------------------------------------------------------------------
-- 17. Pending Dues Follow-up / Reminder Log
--     (Actual balance is ALWAYS derived live from v_pending_dues — ZERO drift!)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pending_dues (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id                  UUID NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE RESTRICT,
  customer_id                     UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  due_snapshot_total              NUMERIC(12,2) NOT NULL CHECK (due_snapshot_total >= 0),
  govt_fee_due_snapshot           NUMERIC(12,2) NOT NULL CHECK (govt_fee_due_snapshot >= 0),
  service_charge_due_snapshot     NUMERIC(12,2) NOT NULL CHECK (service_charge_due_snapshot >= 0),
  last_reminder_channel           TEXT CHECK (last_reminder_channel IS NULL OR last_reminder_channel IN ('WhatsApp', 'Email', 'Phone', 'In-Person')),
  last_reminder_at                TIMESTAMPTZ,
  reminder_count                  INTEGER NOT NULL DEFAULT 0 CHECK (reminder_count >= 0),
  next_follow_up_date             DATE,
  updated_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 18. Notifications (In-app + Phase 3 WhatsApp / Email readiness)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type                            public.notification_type NOT NULL,
  severity                        public.notification_severity NOT NULL DEFAULT 'info',
  title                           TEXT NOT NULL,
  message                         TEXT NOT NULL,
  related_route                   TEXT,
  related_entity_id               TEXT,
  channel_readiness               TEXT[] NOT NULL DEFAULT ARRAY['In-App'],
  recipient_employee_id           UUID REFERENCES public.employee_profiles(id) ON DELETE CASCADE,
  is_read                         BOOLEAN NOT NULL DEFAULT FALSE,
  read_at                         TIMESTAMPTZ,
  created_at                      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- -----------------------------------------------------------------------------
-- 19. Audit Logs (append-only, immutable, NO UPDATE / NO DELETE)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  occurred_at                     TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  actor_id                        UUID REFERENCES public.employee_profiles(id) ON DELETE RESTRICT,
  actor_name                      TEXT NOT NULL,
  action                          public.audit_action NOT NULL,
  entity_type                     public.audit_entity_type NOT NULL,
  entity_id                       TEXT NOT NULL,
  summary                         TEXT NOT NULL,
  before_snapshot                 JSONB,
  after_snapshot                  JSONB
);

-- Updated-at triggers on mutable master tables
DROP TRIGGER IF EXISTS trg_business_settings_updated_at ON public.business_settings;
CREATE TRIGGER trg_business_settings_updated_at BEFORE UPDATE ON public.business_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_employee_profiles_updated_at ON public.employee_profiles;
CREATE TRIGGER trg_employee_profiles_updated_at BEFORE UPDATE ON public.employee_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_customers_updated_at ON public.customers;
CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_services_updated_at ON public.services;
CREATE TRIGGER trg_services_updated_at BEFORE UPDATE ON public.services FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_applications_updated_at ON public.applications;
CREATE TRIGGER trg_applications_updated_at BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_customer_documents_updated_at ON public.customer_documents;
CREATE TRIGGER trg_customer_documents_updated_at BEFORE UPDATE ON public.customer_documents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_pending_dues_updated_at ON public.pending_dues;
CREATE TRIGGER trg_pending_dues_updated_at BEFORE UPDATE ON public.pending_dues FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
