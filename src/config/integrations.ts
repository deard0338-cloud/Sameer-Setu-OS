import type { IntegrationContract } from '../types/erp'

// Future Integration Readiness Specifications
// Phase 1 runs 100% locally in browser state + localStorage.
// Do NOT place live API keys, tokens, or credentials in frontend source code.

export const INTEGRATION_CONTRACTS: IntegrationContract[] = [
  {
    id: 'supabase-db',
    name: 'Supabase PostgreSQL Database',
    phase: 'Phase 2',
    category: 'Database',
    status: 'Planned — Not Connected',
    description:
      'Replace the local StorageAdapter in src/services/storageAdapter.ts with typed Supabase table queries, RLS policies, and atomic RPC transactions for payments & reversals.',
    envPlaceholders: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'],
    plannedCapabilities: [
      'customers, services, applications, application_notes tables',
      'immutable payments, reversals, cash_book, expenses ledger tables',
      'daily_closings lock table & audit_logs append-only trigger',
      'Postgres RPC for atomic payment + receipt + cashbook posting',
    ],
  },
  {
    id: 'supabase-auth',
    name: 'Supabase Authentication & RBAC',
    phase: 'Phase 2',
    category: 'Auth',
    status: 'Planned — Not Connected',
    description:
      'Authenticate the 2–3 center employees and owner with email/password or OTP sign-in and enforce Row Level Security by role.',
    envPlaceholders: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'],
    plannedCapabilities: [
      'Session persistence & automatic token refresh',
      'Admin / Senior Operator / Operator / Accountant RLS policies',
      'Restricted reversal & daily closing unlock permissions',
      'Per-employee audit trail attribution via auth.uid()',
    ],
  },
  {
    id: 'supabase-storage',
    name: 'Supabase Private Storage Vault',
    phase: 'Phase 2',
    category: 'Storage',
    status: 'Planned — Not Connected',
    description:
      'Store sensitive citizen KYC scans (Aadhaar, PAN, 7/12, Passbook) inside a private encrypted bucket with short-lived signed URLs.',
    envPlaceholders: ['VITE_SUPABASE_STORAGE_BUCKET'],
    plannedCapabilities: [
      'Private bucket path convention: vault/{customerId}/{docType}_{ts}.ext',
      'Signed download/preview URLs expiring in 60 seconds',
      'MIME-type & file-size validation policies',
      'Document access logging into audit_logs',
    ],
  },
  {
    id: 'n8n-webhooks',
    name: 'n8n Cloud Webhooks',
    phase: 'Phase 3',
    category: 'Automation',
    status: 'Planned — Not Connected',
    description:
      'Emit signed domain events from src/services/integrationHooks.ts to n8n Cloud workflows for automated reminders, escalations, and daily digests.',
    envPlaceholders: ['N8N_WEBHOOK_BASE_URL (server/edge only)'],
    plannedCapabilities: [
      'application.created / application.status_changed triggers',
      'payment.recorded / payment.reversed triggers',
      'daily_closing.completed executive summary trigger',
      'Scheduled follow-up & overdue dues morning digest',
    ],
  },
  {
    id: 'whatsapp-api',
    name: 'WhatsApp Business API',
    phase: 'Phase 3',
    category: 'Messaging',
    status: 'Planned — Not Connected',
    description:
      'Send approved Marathi/Hindi/English template messages to customers for acknowledgements, missing documents, ready-for-pickup alerts, and pending dues.',
    envPlaceholders: ['WHATSAPP_BUSINESS_TOKEN (n8n / edge only)'],
    plannedCapabilities: [
      'Instant application acknowledgement with receipt summary',
      'Document pending checklist reminder with upload instructions',
      'Ready for delivery notification with balance due (if any)',
      'Polite pending due reminder triggered from Pending Dues screen',
    ],
  },
  {
    id: 'email-notifications',
    name: 'Email Notification Service',
    phase: 'Phase 3',
    category: 'Email',
    status: 'Planned — Not Connected',
    description:
      'Deliver automated Daily Cash Closing reports, high-value reversal alerts, and monthly revenue statements to the center owner.',
    envPlaceholders: ['SMTP_HOST / RESEND_API_KEY (n8n / edge only)'],
    plannedCapabilities: [
      'End-of-day Cash & UPI Closing PDF/HTML report to owner',
      'Instant alert on payment reversal or cash variance > ₹100',
      'Weekly pending dues & ageing summary',
    ],
  },
]
