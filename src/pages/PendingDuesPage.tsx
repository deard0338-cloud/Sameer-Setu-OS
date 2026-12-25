import { AlertCircle, CreditCard, Mail, MessageSquare, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { RecordPaymentModal } from '../components/shared/RecordPaymentModal'
import { Badge, StatusBadge } from '../components/ui/Badge'
import { DataTable, type ColumnDef } from '../components/ui/DataTable'
import { EmptyState } from '../components/ui/EmptyState'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { useERP } from '../context/ERPContext'
import { formatDate, formatINR } from '../lib/format'
import { calcApplicationFinancials } from '../services/erpCalculations'

interface DueRow {
  id: string
  appNumber: string
  customerName: string
  mobile: string
  serviceName: string
  status: string
  submittedDate: string
  totalFee: number
  totalPaid: number
  pendingDue: number
  govtFeeDue: number
  serviceChargeDue: number
  ageingDays: number
  ageingBucket: string
}

export function PendingDuesPage() {
  const { state, prepareDueReminder } = useERP()
  const [query, setQuery] = useState('')
  const [bucketFilter, setBucketFilter] = useState('ALL')
  const [collectAppId, setCollectAppId] = useState<string | null>(null)
  const [reminderPreview, setReminderPreview] = useState<{ channel: 'WhatsApp' | 'Email'; text: string; customer: string } | null>(null)

  const dueRows = useMemo<DueRow[]>(() => {
    const out: DueRow[] = []
    for (const app of state.applications) {
      const fin = calcApplicationFinancials(app, state.payments)
      if (fin.pendingDue <= 0) continue
      const cust = state.customers.find((c) => c.id === app.customerId)
      const svc = state.services.find((s) => s.id === app.serviceId)
      out.push({
        id: app.id,
        appNumber: app.appNumber,
        customerName: cust?.fullName ?? 'Unknown',
        mobile: cust?.mobile ?? '',
        serviceName: svc?.name ?? 'Service',
        status: app.status,
        submittedDate: app.submittedDate,
        totalFee: fin.totalFee,
        totalPaid: fin.totalPaid,
        pendingDue: fin.pendingDue,
        govtFeeDue: fin.govtFeeDue,
        serviceChargeDue: fin.serviceChargeDue,
        ageingDays: fin.ageingDays,
        ageingBucket: fin.ageingBucket,
      })
    }
    return out.sort((a, b) => b.ageingDays - a.ageingDays)
  }, [state.applications, state.customers, state.services, state.payments])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return dueRows.filter((r) => {
      if (bucketFilter !== 'ALL' && r.ageingBucket !== bucketFilter) return false
      if (!q) return true
      return (
        r.customerName.toLowerCase().includes(q) ||
        r.mobile.includes(q) ||
        r.appNumber.toLowerCase().includes(q) ||
        r.serviceName.toLowerCase().includes(q)
      )
    })
  }, [dueRows, query, bucketFilter])

  const summary = useMemo(() => {
    return dueRows.reduce(
      (acc, r) => {
        acc.total += r.pendingDue
        acc.govt += r.govtFeeDue
        acc.service += r.serviceChargeDue
        if (r.status === 'Ready') acc.readyDue += r.pendingDue
        return acc
      },
      { total: 0, govt: 0, service: 0, readyDue: 0 },
    )
  }, [dueRows])

  const buckets = ['0–7 days', '8–15 days', '16–30 days', '30+ days'] as const

  const columns: ColumnDef<DueRow>[] = [
    {
      id: 'customer',
      header: 'Customer & App',
      rowHeader: true,
      sortable: true,
      sortValue: (r) => r.customerName,
      cell: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.customerName}</div>
          <div className="text-[11px] font-normal text-slate-500 tabular-nums">
            {r.appNumber} • {r.mobile}
          </div>
        </div>
      ),
    },
    {
      id: 'service',
      header: 'Service & Status',
      cell: (r) => (
        <div className="space-y-1">
          <div className="max-w-[210px] truncate text-xs font-medium text-slate-800">{r.serviceName}</div>
          <StatusBadge status={r.status} />
        </div>
      ),
    },
    {
      id: 'age',
      header: 'Ageing',
      sortable: true,
      sortValue: (r) => r.ageingDays,
      cell: (r) => (
        <div className="text-xs tabular-nums">
          <Badge tone={r.ageingDays > 15 ? 'rose' : r.ageingDays > 7 ? 'amber' : 'slate'}>
            {r.ageingDays} days
          </Badge>
          <div className="mt-0.5 text-[11px] text-slate-400">{formatDate(r.submittedDate)}</div>
        </div>
      ),
    },
    {
      id: 'split',
      header: 'Govt / Service Due',
      align: 'end',
      cell: (r) => (
        <div className="text-[11px] tabular-nums text-slate-600">
          <div>Govt: {formatINR(r.govtFeeDue)}</div>
          <div>Svc: {formatINR(r.serviceChargeDue)}</div>
        </div>
      ),
    },
    {
      id: 'due',
      header: 'Pending Due',
      align: 'end',
      sortable: true,
      sortValue: (r) => r.pendingDue,
      cell: (r) => (
        <div className="tabular-nums">
          <div className="font-bold text-amber-700">{formatINR(r.pendingDue)}</div>
          <div className="text-[11px] text-slate-400">Paid {formatINR(r.totalPaid)}</div>
        </div>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'end',
      cell: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => {
              const text = prepareDueReminder(r.id, 'WhatsApp')
              setReminderPreview({ channel: 'WhatsApp', text, customer: r.customerName })
            }}
            className="rounded-md border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
            title="Prepare WhatsApp Reminder (Phase 3 n8n Preview)"
            aria-label={`Prepare WhatsApp reminder for ${r.customerName}`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const text = prepareDueReminder(r.id, 'Email')
              setReminderPreview({ channel: 'Email', text, customer: r.customerName })
            }}
            className="rounded-md border border-blue-200 bg-blue-50 p-1.5 text-blue-700 hover:bg-blue-100"
            title="Prepare Email Reminder (Phase 3 n8n Preview)"
            aria-label={`Prepare Email reminder for ${r.customerName}`}
          >
            <Mail className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCollectAppId(r.id)}
            className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
          >
            <CreditCard className="h-3.5 w-3.5" /> Collect
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pending Dues"
        subtitle="Real-time receivable balances computed from net application fees minus active payments & adjustments"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Pending Dues" value={formatINR(summary.total)} sublabel={`${dueRows.length} unpaid applications`} accent="amber" icon={<AlertCircle className="h-5 w-5" />} />
        <StatCard label="Govt Fee Due" value={formatINR(summary.govt)} sublabel="Statutory portion pending" accent="rose" />
        <StatCard label="Service Charge Due" value={formatINR(summary.service)} sublabel="Center revenue pending" accent="blue" />
        <StatCard label="Ready Apps Unpaid" value={formatINR(summary.readyDue)} sublabel="Collect on delivery pickup" accent="emerald" />
      </div>

      {/* Ageing Filter Chips */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setBucketFilter('ALL')}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
            bucketFilter === 'ALL' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          All Ageing ({dueRows.length})
        </button>
        {buckets.map((b) => {
          const count = dueRows.filter((r) => r.ageingBucket === b).length
          return (
            <button
              key={b}
              type="button"
              onClick={() => setBucketFilter(b)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition tabular-nums ${
                bucketFilter === b ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {b} ({count})
            </button>
          )
        })}
      </div>

      <search className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="erp-input pl-9"
            placeholder="Search customer, mobile, application #, or service..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </search>

      <DataTable
        data={filtered}
        columns={columns}
        ariaLabel="Pending customer dues"
        emptyState={
          <EmptyState
            icon={<AlertCircle className="h-6 w-6" />}
            title="All dues cleared!"
            description="There are no pending customer balances matching this filter."
          />
        }
      />

      <RecordPaymentModal
        open={Boolean(collectAppId)}
        onClose={() => setCollectAppId(null)}
        preselectedApplicationId={collectAppId ?? undefined}
      />

      <Modal
        open={Boolean(reminderPreview)}
        onClose={() => setReminderPreview(null)}
        title={`${reminderPreview?.channel ?? ''} Reminder Payload (Phase 3 Preview)`}
        subtitle={`Prepared locally for ${reminderPreview?.customer ?? ''}. No external message was sent.`}
        size="sm"
        footer={
          <button
            type="button"
            onClick={() => setReminderPreview(null)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Done
          </button>
        }
      >
        <div className="space-y-3">
          <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-900">
            In Phase 3, clicking Send will trigger an n8n Cloud Webhook connected to WhatsApp Business API / Email.
          </div>
          <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-sans text-xs leading-relaxed text-slate-800">
            {reminderPreview?.text}
          </pre>
        </div>
      </Modal>
    </div>
  )
}
