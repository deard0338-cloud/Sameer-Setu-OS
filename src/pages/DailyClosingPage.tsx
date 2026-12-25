import { AlertTriangle, CheckCircle2, Lock, LockOpen, Smartphone } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Badge, StatusBadge } from '../components/ui/Badge'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { useERP } from '../context/ERPContext'
import { formatDate, formatDateTime, formatINR, todayISO } from '../lib/format'
import { calcDayCashSummary, calcDayCollectionBreakdown } from '../services/erpCalculations'

const DENOMS = [
  { key: '2000', label: '₹2,000', value: 2000 },
  { key: '500', label: '₹500', value: 500 },
  { key: '200', label: '₹200', value: 200 },
  { key: '100', label: '₹100', value: 100 },
  { key: '50', label: '₹50', value: 50 },
  { key: '20', label: '₹20', value: 20 },
  { key: '10', label: '₹10', value: 10 },
  { key: 'coins', label: 'Coins (₹ Total)', value: 1 },
]

export function DailyClosingPage() {
  const { state, activeEmployee, closeDay, reopenDay } = useERP()
  const [date, setDate] = useState(todayISO())
  const [counts, setCounts] = useState<Record<string, number>>({
    '2000': 0,
    '500': 5,
    '200': 2,
    '100': 1,
    '50': 0,
    '20': 1,
    '10': 0,
    coins: 4,
  })
  const [remarks, setRemarks] = useState('')
  const [error, setError] = useState('')

  // Explicit Reopen / Correction workflow modal
  const [reopenOpen, setReopenOpen] = useState(false)
  const [reopenReason, setReopenReason] = useState('')
  const [reopenError, setReopenError] = useState('')

  const cashSummary = useMemo(() => calcDayCashSummary(state, date), [state, date])
  const coll = useMemo(() => calcDayCollectionBreakdown(state.payments, date), [state.payments, date])

  const activeLockedClosing = state.dailyClosings.find(
    (d) => d.date === date && (d.status === 'Closed' || d.status === 'Closed with Variance'),
  )
  const isLocked = Boolean(activeLockedClosing)
  const priorReopenedCount = state.dailyClosings.filter(
    (d) => d.date === date && d.status === 'Reopened',
  ).length
  const unmatchedUpiCount = state.upiSettlements.filter((u) => u.status !== 'Matched').length

  const displayCounts = activeLockedClosing ? activeLockedClosing.denominations : counts
  const actualCash = useMemo(
    () =>
      activeLockedClosing
        ? activeLockedClosing.actualCash
        : DENOMS.reduce((sum, d) => sum + (counts[d.key] || 0) * d.value, 0),
    [activeLockedClosing, counts],
  )
  const expectedCashDisplay = activeLockedClosing ? activeLockedClosing.expectedCash : cashSummary.expectedCash
  const variance = actualCash - expectedCashDisplay

  const handleCloseDay = (e: FormEvent) => {
    e.preventDefault()
    if (isLocked) {
      setError('This date is already closed and locked. Use "Reopen for Correction" to create a new revision.')
      return
    }
    if (variance !== 0 && remarks.trim().length < 5) {
      setError('Variance detected! Please provide a mandatory explanation before closing the drawer.')
      return
    }
    const res = closeDay({
      date,
      denominations: counts,
      actualCash,
      remarks: remarks.trim() || undefined,
    })
    if (!res.ok) {
      setError(res.error ?? 'Could not close day.')
      return
    }
    setError('')
    setRemarks('')
  }

  const handleReopenSubmit = (e: FormEvent) => {
    e.preventDefault()
    const res = reopenDay(date, reopenReason)
    if (!res.ok) {
      setReopenError(res.error ?? 'Reopen failed.')
      return
    }
    if (activeLockedClosing) {
      setCounts({ ...activeLockedClosing.denominations })
    }
    setReopenReason('')
    setReopenError('')
    setReopenOpen(false)
  }

  const closedByEmp = activeLockedClosing
    ? state.employees.find((e) => e.id === activeLockedClosing.closedBy)
    : undefined

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Closing"
        subtitle="Count physical cash denominations, prevent duplicate closings & preserve immutable revision history"
        badge={
          activeLockedClosing ? (
            <Badge tone="emerald" icon={<Lock className="h-3 w-3" />}>
              Locked (Rev {activeLockedClosing.revision ?? 1})
            </Badge>
          ) : priorReopenedCount > 0 ? (
            <Badge tone="amber" icon={<LockOpen className="h-3 w-3" />}>
              Reopened for Correction
            </Badge>
          ) : (
            <StatusBadge status="Pending" />
          )
        }
        actions={
          <input
            type="date"
            aria-label="Closing date"
            className="erp-input w-auto"
            value={date}
            onChange={(e) => {
              setDate(e.target.value)
              setError('')
            }}
          />
        }
      />

      {activeLockedClosing && (
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div>
              <div className="font-bold">
                {formatDate(activeLockedClosing.date)} is closed and locked (Revision {activeLockedClosing.revision ?? 1})
              </div>
              <p className="mt-0.5 text-emerald-900/90">
                Closed by <strong>{closedByEmp?.fullName ?? 'Staff'}</strong> on {formatDateTime(activeLockedClosing.closedAt)}.
                Duplicate closing is blocked so this record cannot be silently overwritten.
                {activeLockedClosing.remarks ? ` Remarks: "${activeLockedClosing.remarks}"` : ''}
              </p>
              <p className="mt-1 text-[11px] text-emerald-800/80">
                Phase 2 Note: Locking will be enforced server-side via Postgres constraints & RLS.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setReopenReason('')
              setReopenError('')
              setReopenOpen(true)
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-800 shadow-xs hover:bg-amber-50"
          >
            <LockOpen className="h-3.5 w-3.5" /> Reopen for Correction
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Expected Cash Drawer" value={formatINR(expectedCashDisplay)} sublabel={`Opening ${formatINR(activeLockedClosing?.openingCash ?? cashSummary.openingCash)}`} accent="blue" />
        <StatCard label="Physical Count (Actual)" value={formatINR(actualCash)} sublabel={isLocked ? 'Locked snapshot' : 'From denomination sheet'} accent="violet" />
        <StatCard
          label="Cash Variance"
          value={`${variance > 0 ? '+' : ''}${formatINR(variance)}`}
          sublabel={variance === 0 ? 'Exact match!' : variance < 0 ? 'Cash shortage' : 'Cash excess'}
          accent={variance === 0 ? 'emerald' : 'rose'}
        />
        <StatCard
          label="UPI Total (Day)"
          value={formatINR(coll.upiTotal)}
          sublabel={`${unmatchedUpiCount} global unmatched UPI rows`}
          accent={unmatchedUpiCount > 0 ? 'amber' : 'emerald'}
          icon={<Smartphone className="h-5 w-5" />}
        />
      </div>

      <form onSubmit={handleCloseDay} className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        {/* Physical Cash Denomination Counter */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Physical Cash Denomination Counter</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isLocked
                  ? `Read-only locked denomination snapshot for ${formatDate(date)}`
                  : `Enter note counts from the counter drawer for ${formatDate(date)}`}
              </p>
            </div>
            {isLocked && <Badge tone="slate">Read-Only</Badge>}
          </div>

          <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
            {DENOMS.map((d) => {
              const qty = displayCounts[d.key] || 0
              const sub = qty * d.value
              return (
                <div key={d.key} className="grid grid-cols-3 items-center gap-3 px-4 py-2.5 text-sm">
                  <label htmlFor={`denom-${d.key}`} className="font-semibold text-slate-800">
                    {d.label}
                  </label>
                  <input
                    id={`denom-${d.key}`}
                    type="text"
                    inputMode="numeric"
                    disabled={isLocked}
                    className="erp-input text-center tabular-nums disabled:bg-slate-100 disabled:text-slate-500"
                    value={String(qty)}
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value.replace(/\D/g, ''), 10)
                      setCounts((prev) => ({ ...prev, [d.key]: Number.isFinite(val) ? val : 0 }))
                    }}
                  />
                  <div className="text-right font-semibold text-slate-900 tabular-nums">{formatINR(sub)}</div>
                </div>
              )
            })}
            <div className="flex items-center justify-between bg-blue-50/80 px-4 py-3 text-base font-bold text-slate-900 tabular-nums">
              <span>Total Physical Cash</span>
              <span className="text-blue-700">{formatINR(actualCash)}</span>
            </div>
          </div>
        </section>

        {/* Summary & Lock Panel */}
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Day Reconciliation Summary</h2>
            <p className="text-xs text-slate-500">Review Cash Book formula & UPI settlement status</p>
          </div>

          <dl className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs tabular-nums">
            <div className="flex justify-between">
              <dt className="text-slate-500">Opening Cash Float</dt>
              <dd className="font-semibold text-slate-900">{formatINR(activeLockedClosing?.openingCash ?? cashSummary.openingCash)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">+ Cash Customer Receipts</dt>
              <dd className="font-semibold text-emerald-700">+{formatINR(activeLockedClosing?.cashReceipts ?? cashSummary.cashReceipts)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">- Cash Reversal Refunds</dt>
              <dd className="font-semibold text-rose-600">-{formatINR(activeLockedClosing?.cashRefunds ?? cashSummary.cashRefunds)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">- Cash Expenses</dt>
              <dd className="font-semibold text-rose-600">-{formatINR(activeLockedClosing?.cashExpenses ?? cashSummary.cashExpenses)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">- Bank Deposits / Withdrawals</dt>
              <dd className="font-semibold text-rose-600">-{formatINR(activeLockedClosing?.cashBankDeposits ?? cashSummary.cashBankDeposits)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
              <dt>Expected Cash Book Closing</dt>
              <dd>{formatINR(expectedCashDisplay)}</dd>
            </div>
          </dl>

          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 p-3 text-center text-xs tabular-nums">
            <div>
              <div className="text-slate-400">Google Pay</div>
              <div className="mt-0.5 font-bold text-blue-700">{formatINR(activeLockedClosing?.upiTotals.googlePay ?? coll.googlePay)}</div>
            </div>
            <div>
              <div className="text-slate-400">PhonePe</div>
              <div className="mt-0.5 font-bold text-violet-700">{formatINR(activeLockedClosing?.upiTotals.phonePe ?? coll.phonePe)}</div>
            </div>
            <div>
              <div className="text-slate-400">Other UPI</div>
              <div className="mt-0.5 font-bold text-teal-700">{formatINR(activeLockedClosing?.upiTotals.otherUpi ?? coll.otherUpi)}</div>
            </div>
          </div>

          {unmatchedUpiCount > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>{unmatchedUpiCount}</strong> UPI settlement row(s) remain unmatched/disputed. You may still close
                cash now and reconcile UPI next morning.
              </span>
            </div>
          )}

          {variance === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Physical cash matches Cash Book balance accurately!
            </div>
          ) : null}

          <FormField
            label={variance !== 0 ? 'Mandatory Variance Remarks' : 'Closing Remarks (Optional)'}
            htmlFor="dc-rem"
            required={variance !== 0 && !isLocked}
            error={error}
          >
            <textarea
              id="dc-rem"
              rows={3}
              disabled={isLocked}
              className="erp-textarea disabled:bg-slate-100 disabled:text-slate-500"
              value={isLocked ? activeLockedClosing?.remarks ?? '' : remarks}
              onChange={(e) => {
                setRemarks(e.target.value)
                setError('')
              }}
              placeholder="Explain any variance, bank drop plan, or pending UPI note..."
            />
          </FormField>

          <button
            type="submit"
            disabled={isLocked}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            <Lock className="h-4 w-4" />
            {isLocked
              ? `Day Locked (Rev ${activeLockedClosing?.revision ?? 1}) — Reopen Above to Correct`
              : priorReopenedCount > 0
                ? `Post Correction Closing (Rev ${priorReopenedCount + 1})`
                : 'Close & Lock Day'}
          </button>
        </section>
      </form>

      {/* Immutable Revision History */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-bold text-slate-900">Daily Closing & Revision History</h2>
          <p className="text-xs text-slate-500">All prior closings and reopened revisions remain permanently preserved.</p>
        </div>
        <div tabIndex={0} role="region" aria-label="Daily closing history" className="erp-table-wrapper">
          <table className="erp-table stack-mobile">
            <thead>
              <tr>
                <th scope="col">Date & Rev</th>
                <th scope="col" className="!text-end">Expected</th>
                <th scope="col" className="!text-end">Actual</th>
                <th scope="col" className="!text-end">Variance</th>
                <th scope="col" className="!text-end">UPI Total</th>
                <th scope="col">Status</th>
                <th scope="col">Actor / Note</th>
              </tr>
            </thead>
            <tbody>
              {state.dailyClosings.map((dc) => {
                const emp = state.employees.find((e) => e.id === dc.closedBy)
                const upiSum = dc.upiTotals.googlePay + dc.upiTotals.phonePe + dc.upiTotals.otherUpi
                return (
                  <tr key={dc.id}>
                    <th scope="row">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
                        {formatDate(dc.date)}
                        <Badge tone="slate">Rev {dc.revision ?? 1}</Badge>
                      </div>
                      <div className="text-[11px] font-normal text-slate-500">{formatDateTime(dc.closedAt)}</div>
                    </th>
                    <td data-label="Expected" className="text-end tabular-nums">{formatINR(dc.expectedCash)}</td>
                    <td data-label="Actual" className="text-end font-semibold tabular-nums">{formatINR(dc.actualCash)}</td>
                    <td data-label="Variance" className={`text-end font-bold tabular-nums ${dc.variance === 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {dc.variance > 0 ? '+' : ''}
                      {formatINR(dc.variance)}
                    </td>
                    <td data-label="UPI Total" className="text-end tabular-nums">{formatINR(upiSum)}</td>
                    <td data-label="Status">
                      {dc.status === 'Reopened' ? (
                        <Badge tone="amber" icon={<LockOpen className="h-3 w-3" />}>Reopened</Badge>
                      ) : (
                        <StatusBadge status={dc.status} />
                      )}
                    </td>
                    <td data-label="Actor / Note" className="max-w-xs text-xs text-slate-600">
                      <div>{emp?.fullName ?? 'Staff'}</div>
                      {dc.reopenedReason && (
                        <div className="text-[11px] text-amber-800">Reopened: {dc.reopenedReason}</div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Explicit Reopen / Correction Modal */}
      <Modal
        open={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title={`Reopen Closed Day — ${formatDate(date)}`}
        subtitle="Demo UI correction workflow • Previous record stays intact as 'Reopened' in audit history."
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setReopenOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">
              Cancel
            </button>
            <button
              type="submit"
              form="reopen-day-form"
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              Confirm Reopen
            </button>
          </>
        }
      >
        <form id="reopen-day-form" onSubmit={handleReopenSubmit} className="space-y-4">
          {!activeEmployee.permissions.canCloseDay && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
              Demo Mode Note: <strong>{activeEmployee.role}</strong> normally cannot reopen closed days in Phase 2 Supabase RLS.
            </div>
          )}
          <FormField
            label="Mandatory Correction Reason (min 10 chars)"
            htmlFor="reopen-reason"
            required
            error={reopenError}
          >
            <textarea
              id="reopen-reason"
              rows={3}
              className="erp-textarea"
              value={reopenReason}
              onChange={(e) => {
                setReopenReason(e.target.value)
                setReopenError('')
              }}
              placeholder="e.g. Late ₹100 cash receipt slip found under counter register..."
            />
          </FormField>
        </form>
      </Modal>
    </div>
  )
}
