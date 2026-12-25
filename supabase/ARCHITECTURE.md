# SETU SMART ERP — Database Architecture (Phase 2.1)

**Supabase Project ID:** `ogmjtqrykxpqcpaylqjo`  
**Supabase URL:** `https://ogmjtqrykxpqcpaylqjo.supabase.co`  
**Status:** Architecture prepared locally — **migrations NOT executed**, frontend **NOT connected**.

---

## Entity Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--o| EMPLOYEE_PROFILES : "maps 1:1"
    EMPLOYEE_PROFILES ||--o{ APPLICATIONS : "assigned_to / created_by"
    EMPLOYEE_PROFILES ||--o{ PAYMENTS : "collected_by"
    EMPLOYEE_PROFILES ||--o{ DAILY_CLOSING : "closed_by"
    EMPLOYEE_PROFILES ||--o{ AUDIT_LOGS : "actor_id"

    CUSTOMERS ||--o{ APPLICATIONS : "submits"
    CUSTOMERS ||--o{ CUSTOMER_DOCUMENTS : "owns"
    CUSTOMERS ||--o{ PAYMENTS : "pays"
    CUSTOMERS ||--o{ RECEIPTS : "receives"

    SERVICES ||--o{ SERVICE_DOCUMENT_REQUIREMENTS : "requires"
    SERVICES ||--o{ APPLICATIONS : "defines fee defaults"

    APPLICATIONS ||--o{ APPLICATION_STATUS_HISTORY : "tracks transitions"
    APPLICATIONS ||--o{ APPLICATION_NOTES : "has notes"
    APPLICATIONS ||--o{ APPLICATION_DOCUMENT_LINKS : "links"
    CUSTOMER_DOCUMENTS ||--o{ APPLICATION_DOCUMENT_LINKS : "reused across apps"

    APPLICATIONS ||--o{ PAYMENTS : "receives partial/full"
    APPLICATIONS ||--o| PENDING_DUES : "reminder snapshot"
    PAYMENTS ||--o{ PAYMENT_REVERSALS_ADJUSTMENTS : "corrected via"
    PAYMENTS ||--o| UPI_SETTLEMENTS : "1:1 match"
    PAYMENTS ||--o| RECEIPTS : "frozen print slip"
    PAYMENT_REVERSALS_ADJUSTMENTS ||--o| RECEIPTS : "reversal/adj slip"

    PAYMENTS ||--o{ CASH_BOOK : "auto Cash in"
    PAYMENT_REVERSALS_ADJUSTMENTS ||--o{ CASH_BOOK : "auto Cash refund/adj"
    EXPENSES ||--o{ CASH_BOOK : "auto Cash out"
    EXPENSES ||--o| EXPENSES : "reversed via"
```

---

## Table Descriptions

| # | Table | Purpose & Key Integrity Rules |
|---|---|---|
| 1 | `business_settings` | Single-row (`id = TRUE`) center profile, prefixes, financial rules & Phase 3 automation preferences. Includes `is_demo_profile`. |
| 2 | `employee_profiles` | Links 1:1 to `auth.users(id)`. Stores role (`Owner`, `Admin`, `Senior Operator`, `Operator`, `Accountant`), cash handling limit, and explicit permission flags. |
| 3 | `customers` | Unique `customer_code` and `mobile` (10-digit Indian format). Stores **masked `aadhaar_last4` only** and `pan_on_file` boolean — never full IDs, OTPs, or portal passwords. |
| 4 | `services` | Configurable service catalog (~30 services). Keeps `govt_fee` and `service_charge` strictly separate. |
| 5 | `service_document_requirements` | Normalized junction table mapping each service to its required `document_type` items. |
| 6 | `applications` | Citizen service intake with `govt_fee`, `service_charge`, `discount`, and stored generated `total_fee`. Unique `(id, customer_id)` enforces cross-table customer integrity. |
| 7 | `application_status_history` | Append-only audit of every status/acknowledgement update (auto-populated by trigger `trg_app_status_history`). |
| 8 | `application_notes` | Timestamped internal operator notes timeline per application. |
| 9 | `customer_documents` | Metadata for files stored in **private bucket `customer-documents`** (max 5 MB, PDF/JPG/JPEG/PNG only). |
| 10 | `application_document_links` | Many-to-many reuse of one customer document across multiple applications. Composite FKs block linking Customer A's doc to Customer B's application. |
| 11 | `payments` | Immutable primary collection rows (`amount > 0`). Enforces `amount = govt_fee_portion + service_charge_portion` and unique non-null `utr_reference`. |
| 12 | `payment_reversals_adjustments` | Dedicated append-only correction ledger linked to `payments.id`. Partial unique index guarantees **at most one `Reversal` per payment**. |
| 13 | `expenses` | Operational center expenses with linked negative `Reversal` entries (`original_expense_id`). No deletion allowed. |
| 14 | `cash_book` | Append-only daily cash drawer ledger. Mutually exclusive `cash_in` / `cash_out` check and closed-day protection trigger. |
| 15 | `upi_settlements` | GPay/PhonePe/Other UPI bank feed. Unique `utr_reference` blocks duplicate imports; partial unique index on `matched_payment_id` enforces **strict 1:1 matching**. |
| 16 | `daily_closing` | Immutable closing & revision history. Partial unique index enforces **only one active locked closing per date**; reopening keeps prior revision archived as `Reopened`. |
| 17 | `receipts` | Frozen printable receipt snapshot (center, customer, service, previous paid, balance after) immune to future price/profile changes. |
| 18 | `pending_dues` | Cached reminder/follow-up tracking table. **Live due amounts are always calculated from `v_pending_dues` view** (zero balance drift). |
| 19 | `notifications` | In-app alerts and Phase 3 WhatsApp/Email readiness metadata. |
| 20 | `audit_logs` | Truly immutable (`NO UPDATE`, `NO DELETE`) activity log with `before_snapshot` and `after_snapshot` JSONB. |

---

## Live Views (`security_invoker = true`)

| View | Purpose |
|---|---|
| `v_application_financials` | Single source of truth for `total_paid`, `govt_fee_paid`, `service_charge_paid`, `pending_due`, `govt_fee_due`, `service_charge_due`, and ageing bucket. |
| `v_pending_dues` | All unpaid applications (`pending_due > 0`) ordered by ageing days descending. |
| `v_daily_cash_summary` | Opening float, receipts, refunds, expenses, bank deposits, adjustments, and expected closing cash per date. |
| `v_cash_book_payment_crosscheck` | Automated reconciliation comparing Cash Book net receipts/refunds against Payments Ledger cash entries per date. |

---

## Safe Database Functions (RPCs)

1. `record_application_payment(...)` — Atomic payment posting with row lock (`FOR UPDATE`), closed-day check, overpayment block, UTR validation, Govt/Service split, Cash Book posting, frozen Receipt snapshot, due snapshot sync, and Audit Log.
2. `reverse_payment(...)` — Owner/Admin/authorized reversal creating a linked negative voucher, marking `is_reversed = TRUE`, refunding Cash Book if Cash, syncing dues, and logging Audit Trail.
3. `create_payment_adjustment(...)` — Linked positive or negative adjustment validating non-zero amount, net-paid limit for refunds, UTR for UPI, Cash Book sync, and Audit Trail.
4. `reverse_expense(...)` — Owner/Admin expense reversal posting linked negative entry and Cash Book refund if Cash.
5. `reconcile_upi_settlement(settlement_id, payment_id)` — Strict 1:1 matching enforcing exact `amount`, exact `mode`, exact normalized `utr_reference`, and neither side already matched.
6. `close_daily_cash(date, denominations, actual_cash, remarks)` — Advisory-locked end-of-day closing computing expected cash server-side and blocking duplicate closings.
7. `reopen_daily_closing(date, reason)` — Owner/Admin reopening requiring 10+ char reason while preserving old revision row as `Reopened`.

---

## Role Permission Matrix (RLS Enforced)

| Capability | Owner / Admin | Senior Operator | Operator | Accountant | `anon` |
|---|---|---|---|---|---|
| Read customers/apps/services | Yes | Yes | Yes | Yes | **Denied** |
| Create/update customers & apps | Yes | Yes | Yes | Yes | **Denied** |
| Upload/read private vault docs | Yes | Yes | Yes | Yes | **Denied** |
| Record payments (via RPC) | Yes | Yes | Yes | Yes | **Denied** |
| Reverse/adjust payments (via RPC) | Yes | Only if flag=true | **Denied** | Only if flag=true | **Denied** |
| Reconcile UPI (via RPC) | Yes | Yes | Yes | Yes | **Denied** |
| Close day (via RPC) | Yes | Only if flag=true | **Denied** | Only if flag=true | **Denied** |
| Reopen closed day (via RPC) | Yes | **Denied** | **Denied** | **Denied** | **Denied** |
| Delete financial / audit rows | **Denied** | **Denied** | **Denied** | **Denied** | **Denied** |
| Edit services / settings / staff | Yes | Services only | **Denied** | **Denied** | **Denied** |
| View audit logs | Yes | If `can_view_reports` | **Denied** | If `can_view_reports` | **Denied** |

---

## Security Guarantees

- **Zero `service_role` keys** anywhere in frontend code or SQL files.
- **Zero OTPs, full Aadhaar numbers, full PAN numbers, or government portal passwords** stored in any column.
- **`customer-documents` Storage bucket** is created with `public = FALSE`, 5 MB limit, and PDF/JPG/JPEG/PNG MIME allowlist.
- **All `SECURITY DEFINER` functions** pin `SET search_path = public, pg_temp` and explicitly verify active employee identity & permissions.
