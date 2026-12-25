import { Printer, Receipt, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ReceiptPreviewModal } from '../components/shared/ReceiptPreviewModal'
import { Badge, PaymentModeBadge, StatusBadge } from '../components/ui/Badge'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { useERP } from '../context/ERPContext'
import { formatDateTime, formatINR } from '../lib/format'
import type { PaymentRecord } from '../types/erp'

export function ReceiptsPage() {
  const { state } = useERP()
  const [query, setQuery] = useState('')
  const [modeFilter, setModeFilter] = useState('ALL')
  const [preview, setPreview] = useState<PaymentRecord | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.payments.filter((p) => {
      if (modeFilter !== 'ALL' && p.mode !== modeFilter) return false
      if (!q) return true
      const cust = state.customers.find((c) => c.id === p.customerId)
      const app = state.applications.find((a) => a.id === p.applicationId)
      return (
        p.receiptNumber.toLowerCase().includes(q) ||
        (cust?.fullName ?? '').toLowerCase().includes(q) ||
        (app?.appNumber ?? '').toLowerCase().includes(q)
      )
    })
  }, [state.payments, state.customers, state.applications, query, modeFilter])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Receipts"
        subtitle="Official printable customer receipts, partial slips, adjustment & reversal vouchers (A4 or 80mm thermal)"
      />

      <search className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="erp-input pl-9"
            placeholder="Search receipt #, customer name, or application #..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select aria-label="Filter by mode" className="erp-select sm:w-44" value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
          <option value="ALL">All Modes</option>
          <option value="Cash">Cash</option>
          <option value="Google Pay">Google Pay</option>
          <option value="PhonePe">PhonePe</option>
          <option value="Other UPI">Other UPI</option>
        </select>
      </search>

      {filtered.length === 0 ? (
        <EmptyState icon={<Receipt className="h-6 w-6" />} title="No receipts found" description="Try another search query." />
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const cust = state.customers.find((c) => c.id === p.customerId)
            const app = state.applications.find((a) => a.id === p.applicationId)
            const svc = state.services.find((s) => s.id === app?.serviceId)
            return (
              <article
                key={p.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">{p.receiptNumber}</span>
                      {p.isReversed && <Badge tone="rose">Reversed</Badge>}
                      {p.entryType !== 'Payment' && <StatusBadge status={p.entryType} />}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">{formatDateTime(p.paidAt)}</div>
                  </div>
                  <PaymentModeBadge mode={p.mode} />
                </div>

                <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs">
                  <div className="font-semibold text-slate-900">{cust?.fullName}</div>
                  <div className="truncate text-slate-600">{svc?.name}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>{app?.appNumber}</span>
                    <span>
                      Govt {formatINR(p.govtFeePortion)} • Svc {formatINR(p.serviceChargePortion)}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className={`text-lg font-bold tabular-nums ${p.amount < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                    {p.amount < 0 ? '-' : ''}
                    {formatINR(Math.abs(p.amount))}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreview(p)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Printer className="h-3.5 w-3.5" /> View / Print
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <ReceiptPreviewModal payment={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
