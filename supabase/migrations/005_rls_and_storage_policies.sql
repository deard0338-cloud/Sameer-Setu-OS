-- =============================================================================
-- SETU SMART ERP — Phase 2.1 Database Architecture
-- Migration 005: Row Level Security (RLS) & Private Storage Bucket Policies
-- SECURITY RULES:
--   - anon role has ZERO access to all tables and private documents.
--   - Only active authenticated employees can access ERP data.
--   - DELETE is forbidden on financial, receipt, closing, and audit tables.
--   - Customer documents bucket is strictly PRIVATE (signed URLs only).
--   - Never expose service_role key in frontend code.
-- =============================================================================

-- Enable RLS on EVERY table
ALTER TABLE public.business_settings               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_profiles               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers                       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services                        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_document_requirements   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_status_history      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_notes               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_documents              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_document_links      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments                        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reversals_adjustments   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses                        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_book                       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upi_settlements                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_closing                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts                        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_dues                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs                      ENABLE ROW LEVEL SECURITY;

-- Revoke broad default privileges from anon
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

-- Grant authenticated execution on safe RPCs (each RPC also checks roles internally!)
GRANT EXECUTE ON FUNCTION public.is_active_employee() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_owner_or_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_employee_permission(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_application_payment(UUID, NUMERIC, public.payment_mode, TEXT, TEXT, TEXT, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_payment(UUID, TEXT, public.payment_mode, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_payment_adjustment(UUID, NUMERIC, public.payment_mode, TEXT, TEXT, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_expense(UUID, TEXT, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_upi_settlement(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_daily_cash(DATE, JSONB, NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reopen_daily_closing(DATE, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 1. Business Settings (all active staff read; Owner/Admin update)
-- -----------------------------------------------------------------------------
CREATE POLICY settings_select ON public.business_settings FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY settings_update ON public.business_settings FOR UPDATE TO authenticated USING (public.is_owner_or_admin()) WITH CHECK (public.is_owner_or_admin());

-- -----------------------------------------------------------------------------
-- 2. Employee Profiles (staff read directory; Owner/Admin manage)
-- -----------------------------------------------------------------------------
CREATE POLICY emp_select ON public.employee_profiles FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY emp_insert ON public.employee_profiles FOR INSERT TO authenticated WITH CHECK (public.is_owner_or_admin() OR public.has_employee_permission('manage_employees'));
CREATE POLICY emp_update ON public.employee_profiles FOR UPDATE TO authenticated USING (public.is_owner_or_admin() OR public.has_employee_permission('manage_employees')) WITH CHECK (public.is_owner_or_admin() OR public.has_employee_permission('manage_employees'));

-- -----------------------------------------------------------------------------
-- 3. Customers (all active staff read/create/update; no delete)
-- -----------------------------------------------------------------------------
CREATE POLICY cust_select ON public.customers FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY cust_insert ON public.customers FOR INSERT TO authenticated WITH CHECK (public.is_active_employee());
CREATE POLICY cust_update ON public.customers FOR UPDATE TO authenticated USING (public.is_active_employee()) WITH CHECK (public.is_active_employee());

-- -----------------------------------------------------------------------------
-- 4. Services & Required Documents (all staff read; permitted staff edit)
-- -----------------------------------------------------------------------------
CREATE POLICY svc_select ON public.services FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY svc_insert ON public.services FOR INSERT TO authenticated WITH CHECK (public.has_employee_permission('edit_services'));
CREATE POLICY svc_update ON public.services FOR UPDATE TO authenticated USING (public.has_employee_permission('edit_services')) WITH CHECK (public.has_employee_permission('edit_services'));

CREATE POLICY svc_req_select ON public.service_document_requirements FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY svc_req_write ON public.service_document_requirements FOR ALL TO authenticated USING (public.has_employee_permission('edit_services')) WITH CHECK (public.has_employee_permission('edit_services'));

-- -----------------------------------------------------------------------------
-- 5. Applications, Status History & Notes
-- -----------------------------------------------------------------------------
CREATE POLICY app_select ON public.applications FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY app_insert ON public.applications FOR INSERT TO authenticated WITH CHECK (public.is_active_employee());
CREATE POLICY app_update ON public.applications FOR UPDATE TO authenticated USING (public.is_active_employee()) WITH CHECK (public.is_active_employee());

CREATE POLICY app_hist_select ON public.application_status_history FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY app_notes_select ON public.application_notes FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY app_notes_insert ON public.application_notes FOR INSERT TO authenticated WITH CHECK (public.is_active_employee());

-- -----------------------------------------------------------------------------
-- 6. Customer Documents & Multi-App Links (private metadata)
-- -----------------------------------------------------------------------------
CREATE POLICY docs_select ON public.customer_documents FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY docs_insert ON public.customer_documents FOR INSERT TO authenticated WITH CHECK (public.is_active_employee());
CREATE POLICY docs_update ON public.customer_documents FOR UPDATE TO authenticated USING (public.is_active_employee()) WITH CHECK (public.is_active_employee());

CREATE POLICY doc_links_select ON public.application_document_links FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY doc_links_insert ON public.application_document_links FOR INSERT TO authenticated WITH CHECK (public.is_active_employee());
CREATE POLICY doc_links_delete ON public.application_document_links FOR DELETE TO authenticated USING (public.is_active_employee());

-- -----------------------------------------------------------------------------
-- 7. Financial Ledgers (writes go through SECURITY DEFINER RPCs; NO DELETE!)
-- -----------------------------------------------------------------------------
CREATE POLICY payments_select ON public.payments FOR SELECT TO authenticated USING (public.is_active_employee());
-- Direct client INSERT/UPDATE/DELETE intentionally omitted; use record_application_payment() / reverse_payment()

CREATE POLICY pay_adj_select ON public.payment_reversals_adjustments FOR SELECT TO authenticated USING (public.is_active_employee());

CREATE POLICY expenses_select ON public.expenses FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY expenses_insert ON public.expenses FOR INSERT TO authenticated WITH CHECK (public.is_active_employee());
CREATE POLICY expenses_update_owner ON public.expenses FOR UPDATE TO authenticated USING (public.is_owner_or_admin()) WITH CHECK (public.is_owner_or_admin());

CREATE POLICY cash_book_select ON public.cash_book FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY cash_book_manual_insert ON public.cash_book FOR INSERT TO authenticated WITH CHECK (
  public.is_active_employee()
  AND entry_type IN ('Opening Float', 'Bank Deposit', 'Owner Withdrawal', 'Adjustment')
);

CREATE POLICY upi_select ON public.upi_settlements FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY upi_insert ON public.upi_settlements FOR INSERT TO authenticated WITH CHECK (public.is_active_employee() AND status = 'Unmatched');
CREATE POLICY upi_dispute_update ON public.upi_settlements FOR UPDATE TO authenticated USING (public.is_active_employee() AND status <> 'Matched') WITH CHECK (status IN ('Unmatched', 'Disputed'));

CREATE POLICY closing_select ON public.daily_closing FOR SELECT TO authenticated USING (public.is_active_employee());
-- Direct INSERT/UPDATE/DELETE omitted; use close_daily_cash() and reopen_daily_closing()

CREATE POLICY receipts_select ON public.receipts FOR SELECT TO authenticated USING (public.is_active_employee());

CREATE POLICY pending_dues_select ON public.pending_dues FOR SELECT TO authenticated USING (public.is_active_employee());
CREATE POLICY pending_dues_reminder_update ON public.pending_dues FOR UPDATE TO authenticated USING (public.is_active_employee()) WITH CHECK (public.is_active_employee());

-- -----------------------------------------------------------------------------
-- 8. Notifications & Audit Logs
-- -----------------------------------------------------------------------------
CREATE POLICY notif_select ON public.notifications FOR SELECT TO authenticated USING (
  public.is_active_employee()
  AND (recipient_employee_id IS NULL OR recipient_employee_id = (SELECT id FROM public.current_employee_row()))
);
CREATE POLICY notif_update_read ON public.notifications FOR UPDATE TO authenticated USING (public.is_active_employee()) WITH CHECK (public.is_active_employee());

-- Audit logs: Owner/Admin/Accountant/Senior Operator with report permission can read; NO client INSERT/UPDATE/DELETE
CREATE POLICY audit_select ON public.audit_logs FOR SELECT TO authenticated USING (
  public.is_owner_or_admin() OR public.has_employee_permission('view_reports')
);

-- -----------------------------------------------------------------------------
-- 9. Supabase Private Storage Bucket: customer-documents
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'customer-documents',
  'customer-documents',
  FALSE,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png'];

-- Drop existing policies safely if re-running
DROP POLICY IF EXISTS setu_docs_read ON storage.objects;
DROP POLICY IF EXISTS setu_docs_upload ON storage.objects;
DROP POLICY IF EXISTS setu_docs_update ON storage.objects;
DROP POLICY IF EXISTS setu_docs_delete_admin ON storage.objects;

-- Private Storage RLS: active authenticated staff only; NO public/anon access!
CREATE POLICY setu_docs_read
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'customer-documents' AND public.is_active_employee());

CREATE POLICY setu_docs_upload
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'customer-documents'
    AND public.is_active_employee()
    AND (storage.foldername(name))[1] = 'vault'
  );

CREATE POLICY setu_docs_update
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'customer-documents' AND public.is_owner_or_admin())
  WITH CHECK (bucket_id = 'customer-documents' AND public.is_owner_or_admin());

CREATE POLICY setu_docs_delete_admin
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'customer-documents' AND public.is_owner_or_admin());
