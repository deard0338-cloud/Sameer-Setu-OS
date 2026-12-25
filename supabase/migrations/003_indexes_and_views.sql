-- =============================================================================
-- SETU SMART ERP — Phase 2.1 Database Architecture
-- Migration 003: Unique Integrity Indexes, Performance Indexes & Ledger Views
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Critical Business-Rule Unique Partial Indexes
-- -----------------------------------------------------------------------------

-- Prevent duplicate non-empty UTR references on payments
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_utr_reference
  ON public.payments (utr_reference)
  WHERE utr_reference IS NOT NULL;

-- Prevent duplicate non-empty UTR references on adjustment entries
CREATE UNIQUE INDEX IF NOT EXISTS ux_payment_adj_utr_reference
  ON public.payment_reversals_adjustments (utr_reference)
  WHERE utr_reference IS NOT NULL;

-- Guarantee a payment can NEVER be reversed more than once
CREATE UNIQUE INDEX IF NOT EXISTS ux_one_reversal_per_payment
  ON public.payment_reversals_adjustments (original_payment_id)
  WHERE entry_type = 'Reversal';

-- Guarantee a single payment receipt can match AT MOST ONE UPI settlement row (strict 1:1)
CREATE UNIQUE INDEX IF NOT EXISTS ux_upi_settlements_one_payment
  ON public.upi_settlements (matched_payment_id)
  WHERE matched_payment_id IS NOT NULL AND status = 'Matched';

-- Guarantee only ONE active (locked) daily closing per calendar date
CREATE UNIQUE INDEX IF NOT EXISTS ux_daily_closing_active_date
  ON public.daily_closing (closing_date)
  WHERE status IN ('Closed', 'Closed with Variance');

-- Prevent duplicate active reversal of the same expense
CREATE UNIQUE INDEX IF NOT EXISTS ux_one_reversal_per_expense
  ON public.expenses (original_expense_id)
  WHERE entry_type = 'Reversal';

-- -----------------------------------------------------------------------------
-- Performance & Search Indexes
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_customers_name_lower ON public.customers (lower(full_name));
CREATE INDEX IF NOT EXISTS idx_customers_kyc_category ON public.customers (kyc_status, category);
CREATE INDEX IF NOT EXISTS idx_customers_alt_mobile ON public.customers (alt_mobile) WHERE alt_mobile IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_services_category_active ON public.services (category, active);

CREATE INDEX IF NOT EXISTS idx_applications_customer ON public.applications (customer_id);
CREATE INDEX IF NOT EXISTS idx_applications_service ON public.applications (service_id);
CREATE INDEX IF NOT EXISTS idx_applications_status_followup ON public.applications (status, follow_up_date);
CREATE INDEX IF NOT EXISTS idx_applications_assigned_status ON public.applications (assigned_to, status);
CREATE INDEX IF NOT EXISTS idx_applications_submitted_date ON public.applications (submitted_date DESC);
CREATE INDEX IF NOT EXISTS idx_applications_ack_no ON public.applications (govt_ack_number) WHERE govt_ack_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_app_status_history_app ON public.application_status_history (application_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_app_notes_app ON public.application_notes (application_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_docs_customer_type ON public.customer_documents (customer_id, doc_type);
CREATE INDEX IF NOT EXISTS idx_customer_docs_status ON public.customer_documents (status);
CREATE INDEX IF NOT EXISTS idx_app_doc_links_app ON public.application_document_links (application_id);
CREATE INDEX IF NOT EXISTS idx_app_doc_links_doc ON public.application_document_links (document_id);

CREATE INDEX IF NOT EXISTS idx_payments_app ON public.payments (application_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON public.payments (customer_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_date_mode ON public.payments (paid_date, mode);
CREATE INDEX IF NOT EXISTS idx_payments_recon_status ON public.payments (reconciliation_status) WHERE mode <> 'Cash';

CREATE INDEX IF NOT EXISTS idx_payment_adj_original ON public.payment_reversals_adjustments (original_payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_adj_app ON public.payment_reversals_adjustments (application_id);
CREATE INDEX IF NOT EXISTS idx_payment_adj_date_mode ON public.payment_reversals_adjustments (entry_date, mode);

CREATE INDEX IF NOT EXISTS idx_expenses_date_cat ON public.expenses (expense_date DESC, category);
CREATE INDEX IF NOT EXISTS idx_cash_book_date_ts ON public.cash_book (entry_date, entry_timestamp);
CREATE INDEX IF NOT EXISTS idx_upi_settlements_status_date ON public.upi_settlements (status, settlement_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_closing_date_rev ON public.daily_closing (closing_date DESC, revision DESC);
CREATE INDEX IF NOT EXISTS idx_receipts_app ON public.receipts (application_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_receipts_customer ON public.receipts (customer_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications (is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs (entity_type, entity_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_occurred ON public.audit_logs (occurred_at DESC);

-- -----------------------------------------------------------------------------
-- Financial Views (security_invoker = true so RLS ALWAYS applies!)
-- -----------------------------------------------------------------------------

-- Live financial balance per application (single source of truth matching src/services/erpCalculations.ts)
CREATE OR REPLACE VIEW public.v_application_financials
WITH (security_invoker = true) AS
WITH pay_totals AS (
  SELECT
    application_id,
    SUM(amount) AS total_paid,
    SUM(govt_fee_portion) AS govt_paid,
    SUM(service_charge_portion) AS service_paid,
    COUNT(*) FILTER (WHERE NOT is_reversed) AS active_payment_count
  FROM public.payments
  GROUP BY application_id
),
adj_totals AS (
  SELECT
    application_id,
    SUM(amount_delta) AS total_delta,
    SUM(govt_fee_delta) AS govt_delta,
    SUM(service_charge_delta) AS service_delta
  FROM public.payment_reversals_adjustments
  GROUP BY application_id
)
SELECT
  a.id AS application_id,
  a.app_number,
  a.customer_id,
  c.full_name AS customer_name,
  c.mobile AS customer_mobile,
  a.service_id,
  s.name AS service_name,
  a.status,
  a.assigned_to,
  a.submitted_date,
  a.follow_up_date,
  a.govt_fee,
  a.service_charge,
  a.discount,
  ROUND(COALESCE(p.total_paid, 0) + COALESCE(j.total_delta, 0), 2) AS total_paid,
  ROUND(COALESCE(p.govt_paid, 0) + COALESCE(j.govt_delta, 0), 2) AS govt_fee_paid,
  ROUND(COALESCE(p.service_paid, 0) + COALESCE(j.service_delta, 0), 2) AS service_charge_paid,
  CASE
    WHEN a.status = 'Rejected' AND (COALESCE(p.total_paid, 0) + COALESCE(j.total_delta, 0)) <= 0 THEN 0::NUMERIC(12,2)
    ELSE a.total_fee
  END AS net_obligation,
  GREATEST(
    0::NUMERIC(12,2),
    ROUND(
      (CASE
        WHEN a.status = 'Rejected' AND (COALESCE(p.total_paid, 0) + COALESCE(j.total_delta, 0)) <= 0 THEN 0::NUMERIC(12,2)
        ELSE a.total_fee
      END) - (COALESCE(p.total_paid, 0) + COALESCE(j.total_delta, 0)),
      2
    )
  ) AS pending_due,
  GREATEST(
    0::NUMERIC(12,2),
    LEAST(
      GREATEST(0::NUMERIC(12,2), a.total_fee - (COALESCE(p.total_paid, 0) + COALESCE(j.total_delta, 0))),
      a.govt_fee - (COALESCE(p.govt_paid, 0) + COALESCE(j.govt_delta, 0))
    )
  ) AS govt_fee_due,
  GREATEST(
    0::NUMERIC(12,2),
    GREATEST(0::NUMERIC(12,2), a.total_fee - (COALESCE(p.total_paid, 0) + COALESCE(j.total_delta, 0))) -
    GREATEST(
      0::NUMERIC(12,2),
      LEAST(
        GREATEST(0::NUMERIC(12,2), a.total_fee - (COALESCE(p.total_paid, 0) + COALESCE(j.total_delta, 0))),
        a.govt_fee - (COALESCE(p.govt_paid, 0) + COALESCE(j.govt_delta, 0))
      )
    )
  ) AS service_charge_due,
  COALESCE(p.active_payment_count, 0) AS active_payment_count,
  GREATEST(0, (CURRENT_DATE - a.submitted_date)) AS ageing_days,
  CASE
    WHEN (CURRENT_DATE - a.submitted_date) <= 7 THEN '0–7 days'
    WHEN (CURRENT_DATE - a.submitted_date) <= 15 THEN '8–15 days'
    WHEN (CURRENT_DATE - a.submitted_date) <= 30 THEN '16–30 days'
    ELSE '30+ days'
  END AS ageing_bucket
FROM public.applications a
JOIN public.customers c ON c.id = a.customer_id
JOIN public.services s ON s.id = a.service_id
LEFT JOIN pay_totals p ON p.application_id = a.id
LEFT JOIN adj_totals j ON j.application_id = a.id;

-- Unpaid customer receivables view
CREATE OR REPLACE VIEW public.v_pending_dues
WITH (security_invoker = true) AS
SELECT *
FROM public.v_application_financials
WHERE pending_due > 0
ORDER BY ageing_days DESC, submitted_date ASC;

-- Daily expected Cash Book closing summary
CREATE OR REPLACE VIEW public.v_daily_cash_summary
WITH (security_invoker = true) AS
SELECT
  entry_date,
  COALESCE(SUM(cash_in) FILTER (WHERE entry_type = 'Opening Float'), 0) AS opening_cash,
  COALESCE(SUM(cash_in) FILTER (WHERE entry_type = 'Customer Receipt'), 0) AS cash_receipts,
  COALESCE(SUM(cash_out) FILTER (WHERE entry_type = 'Reversal Refund'), 0) AS cash_refunds,
  COALESCE(SUM(cash_out) FILTER (WHERE entry_type = 'Expense'), 0) AS cash_expenses,
  COALESCE(SUM(cash_out) FILTER (WHERE entry_type IN ('Bank Deposit', 'Owner Withdrawal')), 0) AS cash_bank_deposits,
  COALESCE(SUM(cash_in) FILTER (WHERE entry_type = 'Adjustment'), 0) AS adjustments_in,
  COALESCE(SUM(cash_out) FILTER (WHERE entry_type = 'Adjustment'), 0) AS adjustments_out,
  COALESCE(SUM(cash_in), 0) - COALESCE(SUM(cash_out), 0) AS expected_cash
FROM public.cash_book
GROUP BY entry_date
ORDER BY entry_date DESC;

-- Live cross-check verifying Cash Book vs Payments Ledger cash totals per date
CREATE OR REPLACE VIEW public.v_cash_book_payment_crosscheck
WITH (security_invoker = true) AS
WITH cb AS (
  SELECT
    entry_date AS tx_date,
    COALESCE(SUM(cash_in) FILTER (WHERE entry_type = 'Customer Receipt'), 0) -
    COALESCE(SUM(cash_out) FILTER (WHERE entry_type = 'Reversal Refund'), 0) AS cash_book_net
  FROM public.cash_book
  GROUP BY entry_date
),
pay AS (
  SELECT
    paid_date AS tx_date,
    COALESCE(SUM(amount), 0) AS gross_cash_payments
  FROM public.payments
  WHERE mode = 'Cash'
  GROUP BY paid_date
),
adj AS (
  SELECT
    entry_date AS tx_date,
    COALESCE(SUM(amount_delta), 0) AS net_cash_reversals_adj
  FROM public.payment_reversals_adjustments
  WHERE mode = 'Cash'
  GROUP BY entry_date
),
all_dates AS (
  SELECT tx_date FROM cb
  UNION
  SELECT tx_date FROM pay
  UNION
  SELECT tx_date FROM adj
)
SELECT
  d.tx_date,
  ROUND(COALESCE(cb.cash_book_net, 0), 2) AS cash_book_net,
  ROUND(COALESCE(pay.gross_cash_payments, 0) + COALESCE(adj.net_cash_reversals_adj, 0), 2) AS payments_ledger_cash_net,
  ROUND(
    COALESCE(cb.cash_book_net, 0) - (COALESCE(pay.gross_cash_payments, 0) + COALESCE(adj.net_cash_reversals_adj, 0)),
    2
  ) AS difference,
  ABS(
    COALESCE(cb.cash_book_net, 0) - (COALESCE(pay.gross_cash_payments, 0) + COALESCE(adj.net_cash_reversals_adj, 0))
  ) < 0.01 AS is_balanced
FROM all_dates d
LEFT JOIN cb ON cb.tx_date = d.tx_date
LEFT JOIN pay ON pay.tx_date = d.tx_date
LEFT JOIN adj ON adj.tx_date = d.tx_date
ORDER BY d.tx_date DESC;
