import {
  CreditCard,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { ReceiptPreviewModal } from '../components/shared/ReceiptPreviewModal'
import { RecordPaymentModal } from '../components/shared/RecordPaymentModal'
import { Badge, PaymentModeBadge, StatusBadge } from '../components/ui/Badge'
import { DataTable, type ColumnDef } from '../components/ui/DataTable'
import { EmptyState } from '../components/ui/EmptyState'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { useERP } from '../context/ERPContext'
import { formatDateTime, formatINR } from '../lib/format'
import { isValidPositiveAmount, isValidUtrReference, normalizeUtr } from '../lib/validation'
import type { PaymentMode, PaymentRecord } from '../types/erp'

export function PaymentsPage() {
  const { state, activeEmployee, reversePayment, createPaymentAdjustment } = useERP()
  const [query, setQuery] = useState('')
  const [modeFilter, setModeFilter] = useState<string>('ALL')
  const [typeFilter, setTypeFilter] = useState<string>('ALL')
  const [recordOpen, setRecordOpen] = useState(false)
  const [previewReceipt, setPreviewReceipt] = useState<PaymentRecord | null>(null)

  // Reversal modal
  const [revTarget, setRevTarget] = useState<PaymentRecord | null>(null)
  const [revReason, setRevReason] = useState('')
  const [revMode, setRevMode] = useState<PaymentMode>('Cash')
  const [revError, setRevError] = useState('')

  // Adjustment modal
  const [adjTarget, setAdjTarget] = useState<PaymentRecord | null>(null)
  const [adjDir, setAdjDir] = useState<'add' | 'deduct'>('add')
  const [adjAmount, setAdjAmount] = useState('')
  const [adjMode, setAdjMode] = useState<PaymentMode>('Cash')
  const [adjUtr, setAdjUtr] = useState('')
  const [adjReason, setAdjReason] = useState('')
  const [adjError, setAdjError] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.payments.filter((p) => {
      if (modeFilter !== 'ALL' && p.mode !== modeFilter) return false
      if (typeFilter !== 'ALL' && p.entryType !== typeFilter) return false
      if (!q) return true
      const cust = state.customers.find((c) => c.id === p.customerId)
      const app = state.applications.find((a) => a.id === p.applicationId)
      return (
        p.receiptNumber.toLowerCase().includes(q) ||
        (p.utrReference ?? '').toLowerCase().includes(q) ||
        (cust?.fullName ?? '').toLowerCase().includes(q) ||
        (app?.appNumber ?? '').toLowerCase().includes(q)
      )
    })
  }, [state.payments, state.customers, state.applications, query, modeFilter, typeFilter])

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, p) => {
        acc.net += p.amount
        acc.govt += p.govtFeePortion
        acc.service += p.serviceChargePortion
        if (p.entryType === 'Reversal') acc.reversals += Math.abs(p.amount)
        return acc
      },
      { net: 0, govt: 0, service: 0, reversals: 0 },
    )
  }, [filtered])

  const handleReverseSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!revTarget) return
    if (revReason.trim().length < 5) {
      setRevError('Please enter a mandatory audit reason (at least 5 characters).')
      return
    }
    reversePayment(revTarget.id, revReason.trim(), revMode)
    setRevTarget(null)
    setRevReason('')
    setRevError('')
  }

  const handleAdjSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!adjTarget) return
    if (!isValidPositiveAmount(adjAmount)) return setAdjError('Enter a valid positive adjustment amount (greater than ₹0).')
    const num = Number(adjAmount)
    if (adjReason.trim().length < 5) return setAdjError('Enter a clear reason for this adjustment (min 5 characters).')
    if (adjMode !== 'Cash' && state.settings.rules.requireUtrForUpi && !isValidUtrReference(adjUtr)) {
      return setAdjError('Enter a valid alphanumeric UTR reference (6–22 characters).')
    }
    const res = createPaymentAdjustment({
      linkedPaymentId: adjTarget.id,
      amount: adjDir === 'add' ? num : -num,
      mode: adjMode,
      utrReference: adjMode === 'Cash' ? undefined : normalizeUtr(adjUtr),
      reason: adjReason.trim(),
    })
    if (!res) return
    setAdjTarget(null)
    setAdjAmount('')
    setAdjUtr('')
    setAdjReason('')
    setAdjError('')
  }

  const columns: ColumnDef<PaymentRecord>[] = [
    {
      id: 'receipt',
      header: 'Receipt / Ref',
      rowHeader: true,
      sortable: true,
      sortValue: (p) => p.receiptNumber,
      cell: (p) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-slate-900 tabular-nums">{p.receiptNumber}</span>
            {p.isReversed && <Badge tone="rose">Reversed</Badge>}
          </div>
          <div className="text-[11px] font-normal text-slate-500 tabular-nums">
            {formatDateTime(p.paidAt)}
          </div>
        </div>
      ),
    },
    {
      id: 'customer',
      header: 'Customer & App',
      cell: (p) => {
        const cust = state.customers.find((c) => c.id === p.customerId)
        const app = state.applications.find((a) => a.id === p.applicationId)
        return (
          <div className="text-xs">
            <div className="font-semibold text-slate-900">{cust?.fullName}</div>
            <div className="text-slate-500 tabular-nums">{app?.appNumber}</div>
          </div>
        )
      },
    },
    {
      id: 'type',
      header: 'Type',
      sortable: true,
      sortValue: (p) => p.entryType,
      cell: (p) =>
        p.entryType === 'Payment' ? (
          <Badge tone="slate">Payment</Badge>
        ) : (
          <StatusBadge status={p.entryType} />
        ),
    },
    {
      id: 'mode',
      header: 'Mode & UTR',
      cell: (p) => (
        <div className="space-y-0.5">
          <PaymentModeBadge mode={p.mode} />
          {p.utrReference && (
            <div className="text-[11px] text-slate-500 tabular-nums">UTR: {p.utrReference}</div>
          )}
        </div>
      ),
    },
    {
      id: 'split',
      header: 'Govt / Svc',
      align: 'end',
      cell: (p) => (
        <div className="text-[11px] tabular-nums text-slate-600">
          <div>Govt: {formatINR(p.govtFeePortion)}</div>
          <div>Svc: {formatINR(p.serviceChargePortion)}</div>
        </div>
      ),
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'end',
      sortable: true,
      sortValue: (p) => p.amount,
      cell: (p) => (
        <span className={`font-bold tabular-nums ${p.amount < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
          {p.amount < 0 ? '-' : ''}
          {formatINR(Math.abs(p.amount))}
        </span>
      ),
    },
    {
      id: 'recon',
      header: 'Recon',
      cell: (p) =>
        p.mode === 'Cash' ? (
          <span className="text-[11px] text-slate-400">Cash Drawer</span>
        ) : (
          <StatusBadge status={p.reconciliationStatus} />
        ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'end',
      cell: (p) => (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => setPreviewReceipt(p)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            title="View / Print Receipt"
            aria-label={`View receipt ${p.receiptNumber}`}
          >
            <Receipt className="h-4 w-4" />
          </button>
          {p.entryType === 'Payment' && !p.isReversed && (
            <>
              <button
                type="button"
                onClick={() => {
                  setAdjTarget(p)
                  setAdjDir('add')
                  setAdjAmount('')
                  setAdjMode(p.mode)
                  setAdjUtr('')
                  setAdjReason('')
                  setAdjError('')
                }}
                className="rounded-md p-1.5 text-amber-600 hover:bg-amber-50"
                title="Create Adjustment"
                aria-label={`Adjust ${p.receiptNumber}`}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setRevTarget(p)
                  setRevMode(p.mode)
                  setRevReason('')
                  setRevError('')
                }}
                className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"
                title="Reverse Transaction (No silent deletion)"
                aria-label={`Reverse ${p.receiptNumber}`}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments Ledger"
        subtitle="Immutable transaction ledger • Corrections use linked Reversal or Adjustment records (no silent deletion)"
        actions={
          <button
            type="button"
            onClick={() => setRecordOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Record Payment
          </button>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Net Filtered Collection</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{formatINR(totals.net)}</div>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
          <div className="text-xs font-medium text-blue-800">Govt Fee Portion</div>
          <div className="mt-1 text-2xl font-bold text-blue-900 tabular-nums">{formatINR(totals.govt)}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="text-xs font-medium text-emerald-800">Service Charge Portion</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900 tabular-nums">{formatINR(totals.service)}</div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
          <div className="text-xs font-medium text-rose-800">Reversed Amount</div>
          <div className="mt-1 text-2xl font-bold text-rose-900 tabular-nums">{formatINR(totals.reversals)}</div>
        </div>
      </div>

      {/* Filters */}
      <search className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="erp-input pl-9"
            placeholder="Search receipt #, UTR, customer, or application #..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select aria-label="Payment mode filter" className="erp-select sm:w-44" value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
          <option value="ALL">All Modes</option>
          <option value="Cash">Cash</option>
          <option value="Google Pay">Google Pay</option>
          <option value="PhonePe">PhonePe</option>
          <option value="Other UPI">Other UPI</option>
        </select>
        <select aria-label="Entry type filter" className="erp-select sm:w-40" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="ALL">All Entries</option>
          <option value="Payment">Payments</option>
          <option value="Reversal">Reversals</option>
          <option value="Adjustment">Adjustments</option>
        </select>
      </search>

      {!activeEmployee.permissions.canReversePayments && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          Note: Active staff view (<strong>{activeEmployee.fullName}</strong> — {activeEmployee.role}) does not normally have reversal permission in production RBAC. Switch to <strong>Sameer Bhaiya (Admin)</strong> in the topbar to test role-based ownership.
        </div>
      )}

      <DataTable
        data={filtered}
        columns={columns}
        ariaLabel="Payments and reversal ledger"
        emptyState={
          <EmptyState
            icon={<CreditCard className="h-6 w-6" />}
            title="No payment records match"
            description="Adjust filters or record a new customer payment."
          />
        }
      />

      {/* Reversal Modal */}
      <Modal
        open={Boolean(revTarget)}
        onClose={() => setRevTarget(null)}
        title={`Reverse Transaction — ${revTarget?.receiptNumber ?? ''}`}
        subtitle="Original record stays preserved in the ledger. A linked negative Reversal voucher will be posted."
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setRevTarget(null)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="rev-form"
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Post Reversal ({revTarget ? `-${formatINR(revTarget.amount)}` : ''})
            </button>
          </>
        }
      >
        <form id="rev-form" onSubmit={handleReverseSubmit} className="space-y-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
            <strong>Audit Protection:</strong> Reversing <strong>{revTarget?.receiptNumber}</strong> will restore the
            application balance due, post a Cash Book refund entry (if refunded in Cash), and write an immutable Audit Log.
          </div>
          <FormField label="Refund Mode" htmlFor="rev-mode">
            <select id="rev-mode" className="erp-select" value={revMode} onChange={(e) => setRevMode(e.target.value as PaymentMode)}>
              <option value="Cash">Cash</option>
              <option value="Google Pay">Google Pay</option>
              <option value="PhonePe">PhonePe</option>
              <option value="Other UPI">Other UPI</option>
            </select>
          </FormField>
          <FormField label="Mandatory Reversal Reason" htmlFor="rev-reason" required error={revError}>
            <textarea
              id="rev-reason"
              rows={3}
              className="erp-textarea"
              value={revReason}
              onChange={(e) => {
                setRevReason(e.target.value)
                setRevError('')
              }}
              placeholder="e.g. Application rejected by SDO office / duplicate entry corrected..."
            />
          </FormField>
        </form>
      </Modal>

      {/* Adjustment Modal */}
      <Modal
        open={Boolean(adjTarget)}
        onClose={() => setAdjTarget(null)}
        title={`Post Adjustment — ${adjTarget?.receiptNumber ?? ''}`}
        subtitle="Create a linked positive or negative adjustment entry without modifying the original receipt."
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAdjTarget(null)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="adj-form"
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              Post Adjustment
            </button>
          </>
        }
      >
        <form id="adj-form" onSubmit={handleAdjSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Direction" htmlFor="adj-dir">
              <select id="adj-dir" className="erp-select" value={adjDir} onChange={(e) => setAdjDir(e.target.value as 'add' | 'deduct')}>
                <option value="add">Additional Collection (+)</option>
                <option value="deduct">Partial Refund / Deduction (-)</option>
              </select>
            </FormField>
            <FormField label="Amount (₹)" htmlFor="adj-amt" required>
              <input
                id="adj-amt"
                type="text"
                inputMode="decimal"
                className="erp-input tabular-nums"
                value={adjAmount}
                onChange={(e) => setAdjAmount(e.target.value.replace(/[^0-9.]/g, ''))}
              />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Mode" htmlFor="adj-mode">
              <select id="adj-mode" className="erp-select" value={adjMode} onChange={(e) => setAdjMode(e.target.value as PaymentMode)}>
                <option value="Cash">Cash</option>
                <option value="Google Pay">Google Pay</option>
                <option value="PhonePe">PhonePe</option>
                <option value="Other UPI">Other UPI</option>
              </select>
            </FormField>
            {adjMode !== 'Cash' && (
              <FormField label="UTR Reference" htmlFor="adj-utr" required={state.settings.rules.requireUtrForUpi}>
                <input id="adj-utr" type="text" className="erp-input tabular-nums" value={adjUtr} onChange={(e) => setAdjUtr(e.target.value)} />
              </FormField>
            )}
          </div>
          <FormField label="Audit Reason" htmlFor="adj-reason" required error={adjError}>
            <textarea
              id="adj-reason"
              rows={2}
              className="erp-textarea"
              value={adjReason}
              onChange={(e) => {
                setAdjReason(e.target.value)
                setAdjError('')
              }}
              placeholder="Explain why this adjustment is required..."
            />
          </FormField>
        </form>
      </Modal>

      <RecordPaymentModal open={recordOpen} onClose={() => setRecordOpen(false)} />
      <ReceiptPreviewModal payment={previewReceipt} onClose={() => setPreviewReceipt(null)} />
    </div>
  )
}
