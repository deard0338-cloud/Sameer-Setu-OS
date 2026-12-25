import { ArrowDownLeft, ArrowUpRight, BookOpen, CheckCircle2, AlertTriangle, Download, Plus, Printer } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Badge } from '../components/ui/Badge'
import { EmptyState } from '../components/ui/EmptyState'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { useERP } from '../context/ERPContext'
import { exportToCSV, formatDate, formatINR, formatTime, todayISO } from '../lib/format'
import { calcDayCashSummary, verifyCashBookVsPayments } from '../services/erpCalculations'
import type { CashEntryType } from '../types/erp'

export function CashBookPage() {
  const { state, addManualCashEntry } = useERP()
  const [selectedDate, setSelectedDate] = useState(todayISO())
  const [typeFilter, setTypeFilter] = useState<string>('ALL')
  const [modalOpen, setModalOpen] = useState(false)

  // Manual entry form
  const [entryType, setEntryType] = useState<Extract<CashEntryType, 'Opening Float' | 'Bank Deposit' | 'Owner Withdrawal' | 'Adjustment'>>('Bank Deposit')
  const [direction, setDirection] = useState<'in' | 'out'>('out')
  const [amount, setAmount] = useState('')
  const [refNo, setRefNo] = useState('')
  const [desc, setDesc] = useState('')
  const [error, setError] = useState('')

  const daySummary = useMemo(() => calcDayCashSummary(state, selectedDate), [state, selectedDate])
  const reconciliationCheck = useMemo(() => verifyCashBookVsPayments(state, selectedDate), [state, selectedDate])

  const ledgerRows = useMemo(() => {
    const sorted = [...daySummary.entries]
      .filter((e) => (typeFilter === 'ALL' ? true : e.type === typeFilter))
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    let running = 0
    return sorted.map((row) => {
      running = running + row.cashIn - row.cashOut
      return { ...row, runningBalance: running }
    })
  }, [daySummary.entries, typeFilter])

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault()
    const num = Number(amount)
    if (!Number.isFinite(num) || num <= 0) return setError('Enter a valid amount > ₹0.')
    if (!desc.trim()) return setError('Enter a clear description.')
    addManualCashEntry({
      date: selectedDate,
      type: entryType,
      direction,
      amount: num,
      referenceNo: refNo.trim() || `MAN-${Date.now().toString().slice(-4)}`,
      description: desc.trim(),
    })
    setModalOpen(false)
    setAmount('')
    setRefNo('')
    setDesc('')
    setError('')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cash Book"
        subtitle={`Chronological drawer ledger for ${formatDate(selectedDate)} • Auto-synced with Cash Receipts, Expenses & Reversals`}
        actions={
          <>
            <input
              type="date"
              aria-label="Select Cash Book date"
              className="erp-input w-auto"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  `cash-book-${selectedDate}.csv`,
                  ['Time', 'Type', 'Ref', 'Description', 'Cash In', 'Cash Out', 'Running Balance'],
                  ledgerRows.map((r) => [
                    formatTime(r.timestamp),
                    r.type,
                    r.referenceNo,
                    r.description,
                    r.cashIn,
                    r.cashOut,
                    r.runningBalance,
                  ]),
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" /> Print
            </button>
            <button
              type="button"
              onClick={() => {
                setEntryType('Bank Deposit')
                setDirection('out')
                setError('')
                setModalOpen(true)
              }}
              className="no-print inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Cash Entry / Contra
            </button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Opening Balance" value={formatINR(daySummary.openingCash)} accent="slate" icon={<BookOpen className="h-5 w-5" />} />
        <StatCard
          label="Cash Receipts (In)"
          value={formatINR(daySummary.cashReceipts + daySummary.otherAdjustmentsIn)}
          sublabel="Customer payments & cash adjustments"
          accent="emerald"
          icon={<ArrowDownLeft className="h-5 w-5" />}
        />
        <StatCard
          label="Cash Outflow"
          value={formatINR(daySummary.cashExpenses + daySummary.cashRefunds + daySummary.cashBankDeposits + daySummary.otherAdjustmentsOut)}
          sublabel={`Exp ${formatINR(daySummary.cashExpenses)} • Refunds ${formatINR(daySummary.cashRefunds)} • Deposit ${formatINR(daySummary.cashBankDeposits)}`}
          accent="rose"
          icon={<ArrowUpRight className="h-5 w-5" />}
        />
        <StatCard label="Expected Closing Cash" value={formatINR(daySummary.expectedCash)} sublabel="Target for physical count" accent="blue" />
      </div>

      {/* Live Cash Book vs Payments Integrity Check */}
      <div
        className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
          reconciliationCheck.isBalanced
            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
            : 'border-rose-200 bg-rose-50/80 text-rose-900'
        }`}
      >
        {reconciliationCheck.isBalanced ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        )}
        <div className="tabular-nums">
          <strong>Ledger Cross-Check ({formatDate(selectedDate)}):</strong>{' '}
          {reconciliationCheck.isBalanced
            ? `Cash Book receipts (${formatINR(reconciliationCheck.cashBookReceiptsIn)}) − refunds (${formatINR(reconciliationCheck.cashBookRefundsOut)}) match Payments Ledger cash net (${formatINR(reconciliationCheck.netPaymentsCash)}). Difference: ₹0.`
            : `Mismatch detected! Cash Book net ${formatINR(reconciliationCheck.netCashBookReceipts)} vs Payments Ledger cash net ${formatINR(reconciliationCheck.netPaymentsCash)} (Difference: ${formatINR(reconciliationCheck.difference)}).`}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="text-xs font-semibold text-slate-600">
          Showing {ledgerRows.length} entries for <span className="text-slate-900">{formatDate(selectedDate)}</span>
        </div>
        <select
          aria-label="Filter by cash entry type"
          className="erp-select w-52"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="ALL">All Entry Types</option>
          <option value="Opening Float">Opening Float</option>
          <option value="Customer Receipt">Customer Receipt</option>
          <option value="Expense">Expense</option>
          <option value="Reversal Refund">Reversal Refund</option>
          <option value="Bank Deposit">Bank Deposit</option>
          <option value="Owner Withdrawal">Owner Withdrawal</option>
          <option value="Adjustment">Adjustment</option>
        </select>
      </div>

      {ledgerRows.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No cash book entries for this date"
          description="Select another date or post an Opening Float / Cash Adjustment entry."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div tabIndex={0} role="region" aria-label="Daily cash book ledger" className="erp-table-wrapper">
            <table className="erp-table stack-mobile">
              <thead>
                <tr>
                  <th scope="col">Time & Ref</th>
                  <th scope="col">Type</th>
                  <th scope="col">Description</th>
                  <th scope="col">Recorded By</th>
                  <th scope="col" className="!text-end">Cash In (₹)</th>
                  <th scope="col" className="!text-end">Cash Out (₹)</th>
                  <th scope="col" className="!text-end">Balance (₹)</th>
                </tr>
              </thead>
              <tbody>
                {ledgerRows.map((row) => {
                  const emp = state.employees.find((e) => e.id === row.recordedBy)
                  return (
                    <tr key={row.id}>
                      <th scope="row">
                        <div className="font-semibold text-slate-900 tabular-nums">{row.referenceNo}</div>
                        <div className="text-[11px] font-normal text-slate-500 tabular-nums">{formatTime(row.timestamp)}</div>
                      </th>
                      <td data-label="Type">
                        <Badge
                          tone={
                            row.type === 'Customer Receipt'
                              ? 'emerald'
                              : row.type === 'Reversal Refund' || row.type === 'Expense'
                                ? 'rose'
                                : row.type === 'Opening Float'
                                  ? 'blue'
                                  : 'amber'
                          }
                        >
                          {row.type}
                        </Badge>
                      </td>
                      <td data-label="Description" className="max-w-sm text-xs text-slate-700">
                        {row.description}
                      </td>
                      <td data-label="Recorded By" className="text-xs text-slate-600">
                        {emp?.fullName.split(' ')[0] ?? 'Staff'}
                      </td>
                      <td data-label="Cash In" className="text-end font-semibold text-emerald-700 tabular-nums">
                        {row.cashIn > 0 ? formatINR(row.cashIn) : '—'}
                      </td>
                      <td data-label="Cash Out" className="text-end font-semibold text-rose-600 tabular-nums">
                        {row.cashOut > 0 ? formatINR(row.cashOut) : '—'}
                      </td>
                      <td data-label="Balance" className="text-end font-bold text-slate-900 tabular-nums">
                        {formatINR(row.runningBalance)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual Cash / Contra Entry Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Manual Cash Entry / Contra"
        subtitle="Record Opening Float, Cash deposited to Bank, Owner Withdrawal, or audited Cash Adjustment."
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700">
              Cancel
            </button>
            <button type="submit" form="cb-entry-form" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              Post Entry
            </button>
          </>
        }
      >
        <form id="cb-entry-form" onSubmit={handleManualSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Entry Type" htmlFor="cb-type">
              <select
                id="cb-type"
                className="erp-select"
                value={entryType}
                onChange={(e) => {
                  const val = e.target.value as typeof entryType
                  setEntryType(val)
                  if (val === 'Opening Float') setDirection('in')
                  if (val === 'Bank Deposit' || val === 'Owner Withdrawal') setDirection('out')
                }}
              >
                <option value="Bank Deposit">Bank Deposit</option>
                <option value="Opening Float">Opening Float</option>
                <option value="Owner Withdrawal">Owner Withdrawal</option>
                <option value="Adjustment">Adjustment</option>
              </select>
            </FormField>
            <FormField label="Direction" htmlFor="cb-dir">
              <select id="cb-dir" className="erp-select" value={direction} onChange={(e) => setDirection(e.target.value as 'in' | 'out')}>
                <option value="in">Cash In (+)</option>
                <option value="out">Cash Out (-)</option>
              </select>
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Amount (₹)" htmlFor="cb-amt" required>
              <input id="cb-amt" type="text" inputMode="decimal" className="erp-input tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} />
            </FormField>
            <FormField label="Reference / Slip No." htmlFor="cb-ref">
              <input id="cb-ref" type="text" className="erp-input" value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="e.g. DEP-SBI-101" />
            </FormField>
          </div>
          <FormField label="Description" htmlFor="cb-desc" required error={error}>
            <textarea id="cb-desc" rows={2} className="erp-textarea" value={desc} onChange={(e) => { setDesc(e.target.value); setError('') }} placeholder="Explain this cash movement..." />
          </FormField>
        </form>
      </Modal>
    </div>
  )
}
