-- =============================================================================
-- SETU SMART ERP — Phase 2.1 Database Architecture
-- Migration 004: Safe Atomic Financial RPC Functions & Integrity Triggers
-- SECURITY: All functions pin SET search_path = public, pg_temp and check auth.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Immutability & Audit Protection Triggers
-- -----------------------------------------------------------------------------

-- Prevent DELETE on all financial, receipt, closing, and audit tables
DROP TRIGGER IF EXISTS trg_no_delete_payments ON public.payments;
CREATE TRIGGER trg_no_delete_payments BEFORE DELETE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.prevent_row_delete();

DROP TRIGGER IF EXISTS trg_no_delete_payment_adj ON public.payment_reversals_adjustments;
CREATE TRIGGER trg_no_delete_payment_adj BEFORE DELETE ON public.payment_reversals_adjustments FOR EACH ROW EXECUTE FUNCTION public.prevent_row_delete();

DROP TRIGGER IF EXISTS trg_no_delete_expenses ON public.expenses;
CREATE TRIGGER trg_no_delete_expenses BEFORE DELETE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.prevent_row_delete();

DROP TRIGGER IF EXISTS trg_no_delete_cash_book ON public.cash_book;
CREATE TRIGGER trg_no_delete_cash_book BEFORE DELETE ON public.cash_book FOR EACH ROW EXECUTE FUNCTION public.prevent_row_delete();

DROP TRIGGER IF EXISTS trg_no_delete_daily_closing ON public.daily_closing;
CREATE TRIGGER trg_no_delete_daily_closing BEFORE DELETE ON public.daily_closing FOR EACH ROW EXECUTE FUNCTION public.prevent_row_delete();

DROP TRIGGER IF EXISTS trg_no_delete_receipts ON public.receipts;
CREATE TRIGGER trg_no_delete_receipts BEFORE DELETE ON public.receipts FOR EACH ROW EXECUTE FUNCTION public.prevent_row_delete();

DROP TRIGGER IF EXISTS trg_no_delete_audit_logs ON public.audit_logs;
CREATE TRIGGER trg_no_delete_audit_logs BEFORE DELETE ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.prevent_row_delete();

DROP TRIGGER IF EXISTS trg_no_delete_app_status_hist ON public.application_status_history;
CREATE TRIGGER trg_no_delete_app_status_hist BEFORE DELETE ON public.application_status_history FOR EACH ROW EXECUTE FUNCTION public.prevent_row_delete();

-- Prevent UPDATE on append-only tables
CREATE OR REPLACE FUNCTION public.prevent_row_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Updates on % are forbidden; this ledger is append-only.', TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_no_update_audit_logs ON public.audit_logs;
CREATE TRIGGER trg_no_update_audit_logs BEFORE UPDATE ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.prevent_row_update();

DROP TRIGGER IF EXISTS trg_no_update_receipts ON public.receipts;
CREATE TRIGGER trg_no_update_receipts BEFORE UPDATE ON public.receipts FOR EACH ROW EXECUTE FUNCTION public.prevent_row_update();

DROP TRIGGER IF EXISTS trg_no_update_cash_book ON public.cash_book;
CREATE TRIGGER trg_no_update_cash_book BEFORE UPDATE ON public.cash_book FOR EACH ROW EXECUTE FUNCTION public.prevent_row_update();

DROP TRIGGER IF EXISTS trg_no_update_payment_adj ON public.payment_reversals_adjustments;
CREATE TRIGGER trg_no_update_payment_adj BEFORE UPDATE ON public.payment_reversals_adjustments FOR EACH ROW EXECUTE FUNCTION public.prevent_row_update();

DROP TRIGGER IF EXISTS trg_no_update_app_status_hist ON public.application_status_history;
CREATE TRIGGER trg_no_update_app_status_hist BEFORE UPDATE ON public.application_status_history FOR EACH ROW EXECUTE FUNCTION public.prevent_row_update();

-- Protect locked daily_closing rows from silent amount/count edits
-- Allows ONLY transition Closed / Closed with Variance -> Reopened
CREATE OR REPLACE FUNCTION public.protect_daily_closing_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status = 'Reopened' THEN
    RAISE EXCEPTION 'Reopened closing record (Rev %) is archived and cannot be modified.', OLD.revision
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status <> 'Reopened'
     OR NEW.opening_cash IS DISTINCT FROM OLD.opening_cash
     OR NEW.cash_receipts IS DISTINCT FROM OLD.cash_receipts
     OR NEW.cash_refunds IS DISTINCT FROM OLD.cash_refunds
     OR NEW.cash_expenses IS DISTINCT FROM OLD.cash_expenses
     OR NEW.cash_bank_deposits IS DISTINCT FROM OLD.cash_bank_deposits
     OR NEW.expected_cash IS DISTINCT FROM OLD.expected_cash
     OR NEW.actual_cash IS DISTINCT FROM OLD.actual_cash
     OR NEW.variance IS DISTINCT FROM OLD.variance
     OR NEW.closing_date IS DISTINCT FROM OLD.closing_date
     OR NEW.revision IS DISTINCT FROM OLD.revision
     OR NEW.closed_by IS DISTINCT FROM OLD.closed_by
     OR NEW.closed_at IS DISTINCT FROM OLD.closed_at THEN
    RAISE EXCEPTION 'Locked daily closing totals cannot be edited directly. Use reopen_daily_closing() to create a new revision.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_daily_closing ON public.daily_closing;
CREATE TRIGGER trg_protect_daily_closing BEFORE UPDATE ON public.daily_closing FOR EACH ROW EXECUTE FUNCTION public.protect_daily_closing_row();

-- Prevent back-dated financial postings into a locked closed day
CREATE OR REPLACE FUNCTION public.assert_date_not_closed(p_date DATE)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_lock BOOLEAN := TRUE;
BEGIN
  SELECT COALESCE(lock_closed_days, TRUE) INTO v_lock FROM public.business_settings WHERE id = TRUE;
  IF v_lock AND EXISTS (
    SELECT 1 FROM public.daily_closing
    WHERE closing_date = p_date
      AND status IN ('Closed', 'Closed with Variance')
  ) THEN
    RAISE EXCEPTION 'Date % is closed and locked. Reopen the day with an audit reason before posting entries.', p_date
      USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_block_closed_day_cash_book()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.assert_date_not_closed(NEW.entry_date);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cash_book_closed_day ON public.cash_book;
CREATE TRIGGER trg_cash_book_closed_day BEFORE INSERT ON public.cash_book FOR EACH ROW EXECUTE FUNCTION public.trg_block_closed_day_cash_book();

-- Automatically record application status transitions
CREATE OR REPLACE FUNCTION public.log_application_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID;
BEGIN
  SELECT id INTO v_actor FROM public.employee_profiles WHERE auth_user_id = auth.uid() LIMIT 1;
  IF v_actor IS NULL THEN
    v_actor := COALESCE(NEW.assigned_to, NEW.created_by);
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.application_status_history (application_id, from_status, to_status, govt_ack_number, note, changed_by)
    VALUES (NEW.id, NULL, NEW.status, NEW.govt_ack_number, 'Application created', v_actor);
  ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.govt_ack_number IS DISTINCT FROM OLD.govt_ack_number THEN
    INSERT INTO public.application_status_history (application_id, from_status, to_status, govt_ack_number, changed_by)
    VALUES (NEW.id, OLD.status, NEW.status, NEW.govt_ack_number, v_actor);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_app_status_history ON public.applications;
CREATE TRIGGER trg_app_status_history AFTER INSERT OR UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.log_application_status_change();

-- -----------------------------------------------------------------------------
-- 2. Auth Helper Functions (used by both RPCs and RLS in Migration 005)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_employee_row()
RETURNS public.employee_profiles
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT * FROM public.employee_profiles
  WHERE auth_user_id = auth.uid()
    AND active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_employee()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.employee_profiles
    WHERE auth_user_id = auth.uid() AND active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.employee_profiles
    WHERE auth_user_id = auth.uid()
      AND active = TRUE
      AND role IN ('Owner', 'Admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.has_employee_permission(p_perm TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.employee_profiles
    WHERE auth_user_id = auth.uid()
      AND active = TRUE
      AND (
        role IN ('Owner', 'Admin')
        OR (p_perm = 'reverse_payments' AND can_reverse_payments)
        OR (p_perm = 'close_day' AND can_close_day)
        OR (p_perm = 'reopen_day' AND can_reopen_day)
        OR (p_perm = 'edit_services' AND can_edit_services)
        OR (p_perm = 'view_reports' AND can_view_reports)
        OR (p_perm = 'manage_employees' AND can_manage_employees)
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- 3. Atomic Financial RPC Functions
-- -----------------------------------------------------------------------------

-- Sync cached due snapshot into public.pending_dues (never used as primary truth; v_pending_dues is truth)
CREATE OR REPLACE FUNCTION public.sync_pending_due_snapshot(p_application_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_fin RECORD;
BEGIN
  SELECT * INTO v_fin FROM public.v_application_financials WHERE application_id = p_application_id;
  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO public.pending_dues (
    application_id, customer_id, due_snapshot_total, govt_fee_due_snapshot, service_charge_due_snapshot, next_follow_up_date
  ) VALUES (
    v_fin.application_id, v_fin.customer_id, v_fin.pending_due, v_fin.govt_fee_due, v_fin.service_charge_due, v_fin.follow_up_date
  )
  ON CONFLICT (application_id) DO UPDATE SET
    due_snapshot_total = EXCLUDED.due_snapshot_total,
    govt_fee_due_snapshot = EXCLUDED.govt_fee_due_snapshot,
    service_charge_due_snapshot = EXCLUDED.service_charge_due_snapshot,
    next_follow_up_date = EXCLUDED.next_follow_up_date,
    updated_at = timezone('utc', now());
END;
$$;

-- Atomic: Record a payment (supports partial & multiple payments, govt/service split, cashbook, receipt, audit)
CREATE OR REPLACE FUNCTION public.record_application_payment(
  p_application_id UUID,
  p_amount NUMERIC(12,2),
  p_mode public.payment_mode,
  p_utr_reference TEXT DEFAULT NULL,
  p_upi_sender_name TEXT DEFAULT NULL,
  p_remarks TEXT DEFAULT NULL,
  p_paid_date DATE DEFAULT CURRENT_DATE
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor public.employee_profiles;
  v_settings public.business_settings;
  v_app public.applications;
  v_cust public.customers;
  v_svc public.services;
  v_fin RECORD;
  v_utr TEXT;
  v_govt_portion NUMERIC(12,2);
  v_svc_portion NUMERIC(12,2);
  v_receipt_no TEXT;
  v_seq BIGINT;
  v_payment public.payments;
  v_balance_after NUMERIC(12,2);
BEGIN
  IF NOT public.is_active_employee() THEN
    RAISE EXCEPTION 'Unauthorized: active employee profile required.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_actor FROM public.current_employee_row();
  SELECT * INTO v_settings FROM public.business_settings WHERE id = TRUE;

  PERFORM public.assert_date_not_closed(p_paid_date);

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.';
  END IF;

  -- Lock application row to prevent concurrent overpayment races
  SELECT * INTO v_app FROM public.applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Application not found.';
  END IF;

  SELECT * INTO v_fin FROM public.v_application_financials WHERE application_id = p_application_id;
  IF p_amount > v_fin.pending_due + 0.009 THEN
    RAISE EXCEPTION 'Overpayment blocked: amount ₹% exceeds pending balance ₹%.', p_amount, v_fin.pending_due;
  END IF;

  IF NOT COALESCE(v_settings.allow_partial_payments, TRUE) AND p_amount < v_fin.pending_due THEN
    RAISE EXCEPTION 'Partial payments are disabled in business settings.';
  END IF;

  v_utr := CASE WHEN p_mode = 'Cash' THEN NULL ELSE public.normalize_utr(p_utr_reference) END;
  IF p_mode <> 'Cash' AND COALESCE(v_settings.require_utr_for_upi, TRUE) AND (v_utr IS NULL OR v_utr !~ '^[A-Z0-9]{6,22}$') THEN
    RAISE EXCEPTION 'Valid 6-22 character alphanumeric UTR reference is required for % payments.', p_mode;
  END IF;

  -- Govt fee allocated first, remaining to service charge
  v_govt_portion := ROUND(GREATEST(0, LEAST(p_amount, v_fin.govt_fee_due)), 2);
  v_svc_portion := ROUND(GREATEST(0, p_amount - v_govt_portion), 2);

  PERFORM pg_advisory_xact_lock(hashtext('setu_receipt_seq'));
  SELECT COUNT(*) + 1 INTO v_seq FROM public.payments;
  v_receipt_no := COALESCE(v_settings.receipt_prefix, 'RCP-2026') || '-' || lpad(v_seq::TEXT, 4, '0');

  SELECT * INTO v_cust FROM public.customers WHERE id = v_app.customer_id;
  SELECT * INTO v_svc FROM public.services WHERE id = v_app.service_id;

  INSERT INTO public.payments (
    receipt_number, application_id, customer_id, amount,
    govt_fee_portion, service_charge_portion, mode, utr_reference,
    upi_sender_name, reconciliation_status, remarks, collected_by, paid_date
  ) VALUES (
    v_receipt_no, v_app.id, v_app.customer_id, p_amount,
    v_govt_portion, v_svc_portion, p_mode, v_utr,
    CASE WHEN p_mode = 'Cash' THEN NULL ELSE p_upi_sender_name END,
    CASE WHEN p_mode = 'Cash' THEN 'Not Applicable' ELSE 'Unmatched' END,
    p_remarks, v_actor.id, p_paid_date
  )
  RETURNING * INTO v_payment;

  IF p_mode = 'Cash' THEN
    INSERT INTO public.cash_book (
      entry_date, entry_type, reference_no, description, cash_in, cash_out, linked_payment_id, recorded_by
    ) VALUES (
      p_paid_date, 'Customer Receipt', v_receipt_no,
      v_cust.full_name || ' — ' || v_svc.name || ' (' || v_app.app_number || ')',
      p_amount, 0, v_payment.id, v_actor.id
    );
  END IF;

  v_balance_after := GREATEST(0, ROUND(v_fin.pending_due - p_amount, 2));

  INSERT INTO public.receipts (
    receipt_number, entry_type, payment_id, application_id, customer_id,
    amount, govt_fee_portion, service_charge_portion,
    previous_paid_snapshot, balance_after_snapshot, mode, utr_reference,
    center_snapshot, customer_snapshot, service_snapshot, issued_by
  ) VALUES (
    v_receipt_no, 'Payment', v_payment.id, v_app.id, v_app.customer_id,
    p_amount, v_govt_portion, v_svc_portion,
    v_fin.total_paid, v_balance_after, p_mode, v_utr,
    jsonb_build_object('center_name', v_settings.center_name, 'center_code', v_settings.center_code, 'address', v_settings.address, 'phone', v_settings.phone),
    jsonb_build_object('customer_code', v_cust.customer_code, 'full_name', v_cust.full_name, 'mobile', v_cust.mobile),
    jsonb_build_object('code', v_svc.code, 'name', v_svc.name, 'app_number', v_app.app_number, 'govt_ack_number', v_app.govt_ack_number),
    v_actor.id
  );

  PERFORM public.sync_pending_due_snapshot(v_app.id);

  INSERT INTO public.audit_logs (actor_id, actor_name, action, entity_type, entity_id, summary, after_snapshot)
  VALUES (
    v_actor.id, v_actor.full_name, 'PAYMENT_RECORDED', 'Payment', v_receipt_no,
    format('Recorded %s payment ₹%s for %s (Govt ₹%s, Service ₹%s).', p_mode, p_amount, v_app.app_number, v_govt_portion, v_svc_portion),
    jsonb_build_object('amount', p_amount, 'mode', p_mode, 'utr_reference', v_utr, 'balance_after', v_balance_after)
  );

  RETURN v_payment;
END;
$$;

-- Atomic: Non-destructive payment reversal (Owner/Admin or can_reverse_payments)
CREATE OR REPLACE FUNCTION public.reverse_payment(
  p_payment_id UUID,
  p_reason TEXT,
  p_refund_mode public.payment_mode DEFAULT NULL,
  p_entry_date DATE DEFAULT CURRENT_DATE
)
RETURNS public.payment_reversals_adjustments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor public.employee_profiles;
  v_orig public.payments;
  v_mode public.payment_mode;
  v_voucher_no TEXT;
  v_seq BIGINT;
  v_rev public.payment_reversals_adjustments;
  v_cust public.customers;
BEGIN
  IF NOT public.has_employee_permission('reverse_payments') THEN
    RAISE EXCEPTION 'Unauthorized: only Owner/Admin or authorized staff can reverse payments.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_actor FROM public.current_employee_row();

  IF char_length(btrim(COALESCE(p_reason, ''))) < 5 THEN
    RAISE EXCEPTION 'A mandatory reversal reason (minimum 5 characters) is required.';
  END IF;

  PERFORM public.assert_date_not_closed(p_entry_date);

  SELECT * INTO v_orig FROM public.payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment record not found.'; END IF;
  IF v_orig.is_reversed THEN RAISE EXCEPTION 'Payment % has already been reversed.', v_orig.receipt_number; END IF;

  v_mode := COALESCE(p_refund_mode, v_orig.mode);
  PERFORM pg_advisory_xact_lock(hashtext('setu_rev_seq'));
  SELECT COUNT(*) + 1 INTO v_seq FROM public.payment_reversals_adjustments WHERE entry_type = 'Reversal';
  v_voucher_no := 'REV-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(v_seq::TEXT, 4, '0');

  INSERT INTO public.payment_reversals_adjustments (
    voucher_number, original_payment_id, application_id, customer_id,
    entry_type, amount_delta, govt_fee_delta, service_charge_delta,
    mode, reconciliation_status, reason, recorded_by, entry_date
  ) VALUES (
    v_voucher_no, v_orig.id, v_orig.application_id, v_orig.customer_id,
    'Reversal', -v_orig.amount, -v_orig.govt_fee_portion, -v_orig.service_charge_portion,
    v_mode, CASE WHEN v_mode = 'Cash' THEN 'Not Applicable' ELSE 'Unmatched' END,
    btrim(p_reason), v_actor.id, p_entry_date
  )
  RETURNING * INTO v_rev;

  UPDATE public.payments
  SET is_reversed = TRUE, reversed_at = timezone('utc', now()), reversal_reason = btrim(p_reason)
  WHERE id = v_orig.id;

  SELECT * INTO v_cust FROM public.customers WHERE id = v_orig.customer_id;

  IF v_mode = 'Cash' THEN
    INSERT INTO public.cash_book (
      entry_date, entry_type, reference_no, description, cash_in, cash_out,
      linked_payment_id, linked_adjustment_id, is_adjustment, recorded_by
    ) VALUES (
      p_entry_date, 'Reversal Refund', v_voucher_no,
      format('Refund to %s (reversal of %s): %s', v_cust.full_name, v_orig.receipt_number, btrim(p_reason)),
      0, v_orig.amount, v_orig.id, v_rev.id, TRUE, v_actor.id
    );
  END IF;

  PERFORM public.sync_pending_due_snapshot(v_orig.application_id);

  INSERT INTO public.audit_logs (actor_id, actor_name, action, entity_type, entity_id, summary, before_snapshot, after_snapshot)
  VALUES (
    v_actor.id, v_actor.full_name, 'REVERSAL_CREATED', 'Payment', v_voucher_no,
    format('Reversed %s via %s (-₹%s). Reason: %s', v_orig.receipt_number, v_voucher_no, v_orig.amount, btrim(p_reason)),
    jsonb_build_object('receipt_number', v_orig.receipt_number, 'amount', v_orig.amount, 'is_reversed', FALSE),
    jsonb_build_object('voucher_number', v_voucher_no, 'refund_amount', -v_orig.amount, 'mode', v_mode, 'reason', btrim(p_reason))
  );

  RETURN v_rev;
END;
$$;

-- Atomic: Strict 1:1 UPI settlement matching (amount + mode + UTR + neither already matched)
CREATE OR REPLACE FUNCTION public.reconcile_upi_settlement(
  p_settlement_id UUID,
  p_payment_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor public.employee_profiles;
  v_s public.upi_settlements;
  v_p public.payments;
BEGIN
  IF NOT public.is_active_employee() THEN
    RAISE EXCEPTION 'Unauthorized: active employee required.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_actor FROM public.current_employee_row();

  SELECT * INTO v_s FROM public.upi_settlements WHERE id = p_settlement_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'UPI settlement row not found.'; END IF;
  IF v_s.status = 'Matched' OR v_s.matched_payment_id IS NOT NULL THEN
    RAISE EXCEPTION 'Settlement UTR % is already matched.', v_s.utr_reference;
  END IF;

  SELECT * INTO v_p FROM public.payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment receipt not found.'; END IF;
  IF v_p.mode = 'Cash' OR v_p.is_reversed THEN
    RAISE EXCEPTION 'Cannot match a Cash or reversed payment receipt.';
  END IF;
  IF v_p.reconciliation_status = 'Matched' THEN
    RAISE EXCEPTION 'Payment receipt % is already matched.', v_p.receipt_number;
  END IF;
  IF v_s.app::TEXT <> v_p.mode::TEXT THEN
    RAISE EXCEPTION 'Payment mode mismatch: settlement is %, receipt is %.', v_s.app, v_p.mode;
  END IF;
  IF ABS(v_s.amount - v_p.amount) >= 0.01 THEN
    RAISE EXCEPTION 'Amount mismatch: settlement ₹% vs receipt ₹%. Flag as Disputed instead.', v_s.amount, v_p.amount;
  END IF;
  IF public.normalize_utr(v_s.utr_reference) IS DISTINCT FROM public.normalize_utr(v_p.utr_reference) THEN
    RAISE EXCEPTION 'UTR mismatch: settlement % vs receipt %.', v_s.utr_reference, COALESCE(v_p.utr_reference, 'missing');
  END IF;

  UPDATE public.upi_settlements
  SET status = 'Matched', matched_payment_id = v_p.id, matched_by = v_actor.id,
      matched_at = timezone('utc', now()), note = 'Verified 1:1 match with ' || v_p.receipt_number
  WHERE id = v_s.id;

  UPDATE public.payments
  SET reconciliation_status = 'Matched', reconciled_at = timezone('utc', now()), reconciled_by = v_actor.id
  WHERE id = v_p.id;

  INSERT INTO public.audit_logs (actor_id, actor_name, action, entity_type, entity_id, summary, after_snapshot)
  VALUES (
    v_actor.id, v_actor.full_name, 'RECONCILE_MATCH', 'UPI', v_s.utr_reference,
    format('Verified 1:1 UPI match: %s ₹%s (%s) ↔ %s.', v_s.app, v_s.amount, v_s.utr_reference, v_p.receipt_number),
    jsonb_build_object('settlement_id', v_s.id, 'payment_id', v_p.id, 'receipt_number', v_p.receipt_number, 'amount', v_s.amount)
  );
END;
$$;

-- Atomic: Lock daily closing (computes expected cash server-side & prevents duplicates)
CREATE OR REPLACE FUNCTION public.close_daily_cash(
  p_date DATE,
  p_denominations JSONB,
  p_actual_cash NUMERIC(12,2),
  p_remarks TEXT DEFAULT NULL
)
RETURNS public.daily_closing
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor public.employee_profiles;
  v_settings public.business_settings;
  v_opening NUMERIC(12,2);
  v_receipts NUMERIC(12,2);
  v_refunds NUMERIC(12,2);
  v_expenses NUMERIC(12,2);
  v_deposits NUMERIC(12,2);
  v_expected NUMERIC(12,2);
  v_variance NUMERIC(12,2);
  v_rev INTEGER;
  v_upi JSONB;
  v_apps_count INTEGER;
  v_record public.daily_closing;
BEGIN
  IF NOT public.has_employee_permission('close_day') THEN
    RAISE EXCEPTION 'Unauthorized: employee cannot perform daily closing.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_actor FROM public.current_employee_row();
  SELECT * INTO v_settings FROM public.business_settings WHERE id = TRUE;

  PERFORM pg_advisory_xact_lock(hashtext('daily_closing_' || p_date::TEXT));

  IF EXISTS (
    SELECT 1 FROM public.daily_closing
    WHERE closing_date = p_date AND status IN ('Closed', 'Closed with Variance')
  ) THEN
    RAISE EXCEPTION 'Day % is already closed and locked. Use reopen_daily_closing() to create a new revision.', p_date;
  END IF;

  SELECT COALESCE(opening_cash, v_settings.opening_cash_default),
         COALESCE(cash_receipts, 0),
         COALESCE(cash_refunds, 0),
         COALESCE(cash_expenses, 0),
         COALESCE(cash_bank_deposits, 0),
         COALESCE(expected_cash, v_settings.opening_cash_default)
  INTO v_opening, v_receipts, v_refunds, v_expenses, v_deposits, v_expected
  FROM public.v_daily_cash_summary
  WHERE entry_date = p_date;

  IF NOT FOUND THEN
    v_opening := COALESCE(v_settings.opening_cash_default, 0);
    v_receipts := 0; v_refunds := 0; v_expenses := 0; v_deposits := 0;
    v_expected := v_opening;
  END IF;

  v_variance := ROUND(p_actual_cash - v_expected, 2);
  IF v_variance <> 0 AND char_length(btrim(COALESCE(p_remarks, ''))) < 5 THEN
    RAISE EXCEPTION 'Variance of ₹% detected. Mandatory remarks (min 5 characters) required.', v_variance;
  END IF;

  SELECT COALESCE(MAX(revision), 0) + 1 INTO v_rev FROM public.daily_closing WHERE closing_date = p_date;

  SELECT jsonb_build_object(
    'googlePay', COALESCE(SUM(amount) FILTER (WHERE mode = 'Google Pay'), 0),
    'phonePe', COALESCE(SUM(amount) FILTER (WHERE mode = 'PhonePe'), 0),
    'otherUpi', COALESCE(SUM(amount) FILTER (WHERE mode = 'Other UPI'), 0),
    'unmatchedCount', (SELECT COUNT(*) FROM public.upi_settlements WHERE status <> 'Matched')
  ) INTO v_upi
  FROM public.payments
  WHERE paid_date = p_date AND NOT is_reversed;

  SELECT COUNT(*) INTO v_apps_count FROM public.applications WHERE submitted_date = p_date;

  INSERT INTO public.daily_closing (
    closing_date, revision, opening_cash, cash_receipts, cash_refunds,
    cash_expenses, cash_bank_deposits, expected_cash, actual_cash, variance,
    denominations, upi_totals, total_applications_created, remarks, status, closed_by
  ) VALUES (
    p_date, v_rev, v_opening, v_receipts, v_refunds,
    v_expenses, v_deposits, v_expected, p_actual_cash, v_variance,
    p_denominations, v_upi, v_apps_count, NULLIF(btrim(COALESCE(p_remarks, '')), ''),
    CASE WHEN v_variance = 0 THEN 'Closed'::public.daily_closing_status ELSE 'Closed with Variance'::public.daily_closing_status END,
    v_actor.id
  )
  RETURNING * INTO v_record;

  INSERT INTO public.audit_logs (actor_id, actor_name, action, entity_type, entity_id, summary, after_snapshot)
  VALUES (
    v_actor.id, v_actor.full_name, 'DAY_CLOSED', 'DailyClosing', v_record.id::TEXT,
    format('Closed day %s (Rev %s — %s). Expected ₹%s, Actual ₹%s, Variance ₹%s.', p_date, v_rev, v_record.status, v_expected, p_actual_cash, v_variance),
    jsonb_build_object('revision', v_rev, 'expected_cash', v_expected, 'actual_cash', p_actual_cash, 'variance', v_variance)
  );

  RETURN v_record;
END;
$$;

-- Atomic: Explicit Reopen for Correction (Owner/Admin only; preserves old row as 'Reopened')
CREATE OR REPLACE FUNCTION public.reopen_daily_closing(
  p_date DATE,
  p_reason TEXT
)
RETURNS public.daily_closing
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor public.employee_profiles;
  v_locked public.daily_closing;
  v_updated public.daily_closing;
BEGIN
  IF NOT (public.is_owner_or_admin() OR public.has_employee_permission('reopen_day')) THEN
    RAISE EXCEPTION 'Unauthorized: only Owner/Admin can reopen a closed day.' USING ERRCODE = '42501';
  END IF;
  IF char_length(btrim(COALESCE(p_reason, ''))) < 10 THEN
    RAISE EXCEPTION 'Mandatory reopen reason (minimum 10 characters) is required.';
  END IF;
  SELECT * INTO v_actor FROM public.current_employee_row();

  SELECT * INTO v_locked
  FROM public.daily_closing
  WHERE closing_date = p_date AND status IN ('Closed', 'Closed with Variance')
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active locked closing found for %.', p_date;
  END IF;

  UPDATE public.daily_closing
  SET status = 'Reopened',
      reopened_by = v_actor.id,
      reopened_at = timezone('utc', now()),
      reopened_reason = btrim(p_reason)
  WHERE id = v_locked.id
  RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (actor_id, actor_name, action, entity_type, entity_id, summary, before_snapshot, after_snapshot)
  VALUES (
    v_actor.id, v_actor.full_name, 'DAY_REOPENED', 'DailyClosing', v_locked.id::TEXT,
    format('Reopened closed day %s (Rev %s). Reason: %s', p_date, v_locked.revision, btrim(p_reason)),
    jsonb_build_object('status', v_locked.status, 'expected_cash', v_locked.expected_cash, 'actual_cash', v_locked.actual_cash),
    jsonb_build_object('status', 'Reopened', 'reopened_by', v_actor.full_name, 'reason', btrim(p_reason))
  );

  RETURN v_updated;
END;
$$;

-- Atomic: Non-destructive payment adjustment (positive extra charge or negative partial refund)
CREATE OR REPLACE FUNCTION public.create_payment_adjustment(
  p_original_payment_id UUID,
  p_amount_delta NUMERIC(12,2),
  p_mode public.payment_mode,
  p_reason TEXT,
  p_utr_reference TEXT DEFAULT NULL,
  p_entry_date DATE DEFAULT CURRENT_DATE
)
RETURNS public.payment_reversals_adjustments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor public.employee_profiles;
  v_settings public.business_settings;
  v_orig public.payments;
  v_fin RECORD;
  v_utr TEXT;
  v_voucher_no TEXT;
  v_seq BIGINT;
  v_adj public.payment_reversals_adjustments;
BEGIN
  IF NOT public.has_employee_permission('reverse_payments') THEN
    RAISE EXCEPTION 'Unauthorized: only Owner/Admin or authorized staff can post adjustments.' USING ERRCODE = '42501';
  END IF;
  IF p_amount_delta IS NULL OR p_amount_delta = 0 THEN
    RAISE EXCEPTION 'Adjustment amount delta must be non-zero.';
  END IF;
  IF char_length(btrim(COALESCE(p_reason, ''))) < 5 THEN
    RAISE EXCEPTION 'Mandatory adjustment reason (minimum 5 characters) is required.';
  END IF;

  SELECT * INTO v_actor FROM public.current_employee_row();
  SELECT * INTO v_settings FROM public.business_settings WHERE id = TRUE;
  PERFORM public.assert_date_not_closed(p_entry_date);

  SELECT * INTO v_orig FROM public.payments WHERE id = p_original_payment_id FOR UPDATE;
  IF NOT FOUND OR v_orig.is_reversed THEN
    RAISE EXCEPTION 'Original payment not found or already reversed.';
  END IF;

  SELECT * INTO v_fin FROM public.v_application_financials WHERE application_id = v_orig.application_id;
  IF p_amount_delta < 0 AND ABS(p_amount_delta) > v_fin.total_paid + 0.009 THEN
    RAISE EXCEPTION 'Refund adjustment ₹% exceeds net paid ₹%.', ABS(p_amount_delta), v_fin.total_paid;
  END IF;

  v_utr := CASE WHEN p_mode = 'Cash' THEN NULL ELSE public.normalize_utr(p_utr_reference) END;
  IF p_mode <> 'Cash' AND COALESCE(v_settings.require_utr_for_upi, TRUE) AND (v_utr IS NULL OR v_utr !~ '^[A-Z0-9]{6,22}$') THEN
    RAISE EXCEPTION 'Valid 6-22 character alphanumeric UTR reference is required for % adjustments.', p_mode;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('setu_adj_seq'));
  SELECT COUNT(*) + 1 INTO v_seq FROM public.payment_reversals_adjustments WHERE entry_type = 'Adjustment';
  v_voucher_no := 'ADJ-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(v_seq::TEXT, 4, '0');

  INSERT INTO public.payment_reversals_adjustments (
    voucher_number, original_payment_id, application_id, customer_id,
    entry_type, amount_delta, govt_fee_delta, service_charge_delta,
    mode, utr_reference, reconciliation_status, reason, recorded_by, entry_date
  ) VALUES (
    v_voucher_no, v_orig.id, v_orig.application_id, v_orig.customer_id,
    'Adjustment', p_amount_delta, 0, p_amount_delta,
    p_mode, v_utr, CASE WHEN p_mode = 'Cash' THEN 'Not Applicable' ELSE 'Unmatched' END,
    btrim(p_reason), v_actor.id, p_entry_date
  )
  RETURNING * INTO v_adj;

  IF p_mode = 'Cash' THEN
    INSERT INTO public.cash_book (
      entry_date, entry_type, reference_no, description, cash_in, cash_out,
      linked_payment_id, linked_adjustment_id, is_adjustment, recorded_by
    ) VALUES (
      p_entry_date, 'Adjustment', v_voucher_no,
      format('Adjustment for %s: %s', v_orig.receipt_number, btrim(p_reason)),
      CASE WHEN p_amount_delta > 0 THEN p_amount_delta ELSE 0 END,
      CASE WHEN p_amount_delta < 0 THEN ABS(p_amount_delta) ELSE 0 END,
      v_orig.id, v_adj.id, TRUE, v_actor.id
    );
  END IF;

  PERFORM public.sync_pending_due_snapshot(v_orig.application_id);

  INSERT INTO public.audit_logs (actor_id, actor_name, action, entity_type, entity_id, summary, after_snapshot)
  VALUES (
    v_actor.id, v_actor.full_name, 'ADJUSTMENT_CREATED', 'Payment', v_voucher_no,
    format('Posted adjustment %s (₹%s) linked to %s. Reason: %s', v_voucher_no, p_amount_delta, v_orig.receipt_number, btrim(p_reason)),
    jsonb_build_object('original_receipt', v_orig.receipt_number, 'amount_delta', p_amount_delta, 'mode', p_mode, 'utr_reference', v_utr)
  );

  RETURN v_adj;
END;
$$;

-- Atomic: Non-destructive expense reversal
CREATE OR REPLACE FUNCTION public.reverse_expense(
  p_expense_id UUID,
  p_reason TEXT,
  p_entry_date DATE DEFAULT CURRENT_DATE
)
RETURNS public.expenses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor public.employee_profiles;
  v_orig public.expenses;
  v_rev_no TEXT;
  v_seq BIGINT;
  v_rev public.expenses;
BEGIN
  IF NOT public.is_owner_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only Owner/Admin can reverse expenses.' USING ERRCODE = '42501';
  END IF;
  IF char_length(btrim(COALESCE(p_reason, ''))) < 5 THEN
    RAISE EXCEPTION 'Mandatory reversal reason (minimum 5 characters) is required.';
  END IF;
  SELECT * INTO v_actor FROM public.current_employee_row();
  PERFORM public.assert_date_not_closed(p_entry_date);

  SELECT * INTO v_orig FROM public.expenses WHERE id = p_expense_id FOR UPDATE;
  IF NOT FOUND OR v_orig.entry_type <> 'Expense' OR v_orig.is_reversed THEN
    RAISE EXCEPTION 'Expense not found or already reversed.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('setu_erev_seq'));
  SELECT COUNT(*) + 1 INTO v_seq FROM public.expenses WHERE entry_type = 'Reversal';
  v_rev_no := 'EREV-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(v_seq::TEXT, 4, '0');

  INSERT INTO public.expenses (
    expense_no, expense_date, category, vendor, description, amount, mode,
    reference_no, entry_type, original_expense_id, is_reversed, reversal_reason, recorded_by
  ) VALUES (
    v_rev_no, p_entry_date, v_orig.category, v_orig.vendor,
    'Reversal of ' || v_orig.expense_no || ': ' || btrim(p_reason),
    -ABS(v_orig.amount), v_orig.mode, v_orig.reference_no,
    'Reversal', v_orig.id, FALSE, btrim(p_reason), v_actor.id
  )
  RETURNING * INTO v_rev;

  UPDATE public.expenses SET is_reversed = TRUE, reversal_reason = btrim(p_reason) WHERE id = v_orig.id;

  IF v_orig.mode = 'Cash' THEN
    INSERT INTO public.cash_book (
      entry_date, entry_type, reference_no, description, cash_in, cash_out, linked_expense_id, is_adjustment, recorded_by
    ) VALUES (
      p_entry_date, 'Adjustment', v_rev_no,
      format('Expense reversal (%s): %s', v_orig.expense_no, btrim(p_reason)),
      ABS(v_orig.amount), 0, v_rev.id, TRUE, v_actor.id
    );
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_name, action, entity_type, entity_id, summary, after_snapshot)
  VALUES (
    v_actor.id, v_actor.full_name, 'REVERSAL_CREATED', 'Expense', v_rev_no,
    format('Reversed expense %s (-₹%s). Reason: %s', v_orig.expense_no, ABS(v_orig.amount), btrim(p_reason)),
    jsonb_build_object('original_expense_no', v_orig.expense_no, 'refund_amount', ABS(v_orig.amount))
  );

  RETURN v_rev;
END;
$$;
