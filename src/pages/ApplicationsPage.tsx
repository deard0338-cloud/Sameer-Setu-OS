import {
  CalendarClock,
  CreditCard,
  FileCheck2,
  FilePlus2,
  Kanban,
  List,
  Receipt,
  Search,
  Send,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ReceiptPreviewModal } from '../components/shared/ReceiptPreviewModal'
import { RecordPaymentModal } from '../components/shared/RecordPaymentModal'
import { Badge, PaymentModeBadge, StatusBadge } from '../components/ui/Badge'
import { DataTable, type ColumnDef } from '../components/ui/DataTable'
import { Drawer } from '../components/ui/Drawer'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { useERP } from '../context/ERPContext'
import { formatDate, formatDateTime, formatINR, todayISO } from '../lib/format'
import { calcApplicationFinancials, getApplicationPayments } from '../services/erpCalculations'
import type { Application, ApplicationStatus, PaymentRecord } from '../types/erp'

const ALL_STATUSES: ApplicationStatus[] = [
  'New',
  'Docs Pending',
  'Submitted',
  'In Process',
  'Ready',
  'Delivered',
  'On Hold',
  'Rejected',
]

const KANBAN_COLS: ApplicationStatus[] = ['New', 'Docs Pending', 'Submitted', 'In Process', 'Ready', 'On Hold']

export function ApplicationsPage() {
  const {
    state,
    updateApplicationStatus,
    updateApplicationFollowUp,
    addApplicationNote,
    toggleApplicationDocCheck,
  } = useERP()
  const navigate = useNavigate()
  const location = useLocation()
  const today = todayISO()

  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [employeeFilter, setEmployeeFilter] = useState<string>('ALL')
  const [followUpFilter, setFollowUpFilter] = useState<string>('ALL')

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [noteInput, setNoteInput] = useState('')
  const [ackInput, setAckInput] = useState('')
  const [payModalAppId, setPayModalAppId] = useState<string | null>(null)
  const [previewReceipt, setPreviewReceipt] = useState<PaymentRecord | null>(null)

  useEffect(() => {
    const st = location.state as { openAppId?: string; statusFilter?: string } | null
    if (st?.openAppId) setSelectedId(st.openAppId)
    if (st?.statusFilter) setStatusFilter(st.statusFilter)
  }, [location.state])

  const selected = state.applications.find((a) => a.id === selectedId) ?? null
  useEffect(() => {
    if (selected) setAckInput(selected.govtAckNumber ?? '')
  }, [selected?.id])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.applications.filter((a) => {
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false
      if (employeeFilter !== 'ALL' && a.assignedTo !== employeeFilter) return false
      if (followUpFilter === 'OVERDUE' && (a.followUpDate >= today || a.status === 'Delivered' || a.status === 'Rejected')) return false
      if (followUpFilter === 'TODAY' && a.followUpDate !== today) return false
      if (followUpFilter === 'DUE_NOW' && (a.followUpDate > today || a.status === 'Delivered' || a.status === 'Rejected')) return false
      if (!q) return true
      const cust = state.customers.find((c) => c.id === a.customerId)
      const svc = state.services.find((s) => s.id === a.serviceId)
      return (
        a.appNumber.toLowerCase().includes(q) ||
        (a.govtAckNumber ?? '').toLowerCase().includes(q) ||
        (cust?.fullName ?? '').toLowerCase().includes(q) ||
        (cust?.mobile ?? '').includes(q) ||
        (svc?.name ?? '').toLowerCase().includes(q)
      )
    })
  }, [state.applications, state.customers, state.services, query, statusFilter, employeeFilter, followUpFilter, today])

  const columns: ColumnDef<Application>[] = [
    {
      id: 'app',
      header: 'Application',
      rowHeader: true,
      sortable: true,
      sortValue: (a) => a.appNumber,
      cell: (a) => (
        <div>
          <div className="flex items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
            {a.appNumber}
            {a.priority === 'Urgent' && <Badge tone="rose">Urgent</Badge>}
          </div>
          <div className="text-xs font-normal text-slate-500 tabular-nums">
            {a.govtAckNumber ? `Ack: ${a.govtAckNumber}` : `Submitted ${formatDate(a.submittedDate)}`}
          </div>
        </div>
      ),
    },
    {
      id: 'customer',
      header: 'Customer & Service',
      sortable: true,
      sortValue: (a) => state.customers.find((c) => c.id === a.customerId)?.fullName ?? '',
      cell: (a) => {
        const cust = state.customers.find((c) => c.id === a.customerId)
        const svc = state.services.find((s) => s.id === a.serviceId)
        return (
          <div>
            <div className="font-semibold text-slate-900">{cust?.fullName}</div>
            <div className="max-w-[240px] truncate text-xs text-slate-500">{svc?.name}</div>
          </div>
        )
      },
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (a) => a.status,
      cell: (a) => <StatusBadge status={a.status} />,
    },
    {
      id: 'staff',
      header: 'Assigned',
      cell: (a) => {
        const emp = state.employees.find((e) => e.id === a.assignedTo)
        return <span className="text-xs text-slate-700">{emp?.fullName.split(' ')[0] ?? '—'}</span>
      },
    },
    {
      id: 'followup',
      header: 'Follow-up',
      sortable: true,
      sortValue: (a) => a.followUpDate,
      cell: (a) => {
        const overdue = a.status !== 'Delivered' && a.status !== 'Rejected' && a.followUpDate < today
        const isToday = a.status !== 'Delivered' && a.status !== 'Rejected' && a.followUpDate === today
        return (
          <span
            className={`text-xs font-medium tabular-nums ${
              overdue ? 'text-rose-600' : isToday ? 'text-amber-700' : 'text-slate-600'
            }`}
          >
            {overdue ? 'Overdue • ' : isToday ? 'Today • ' : ''}
            {formatDate(a.followUpDate)}
          </span>
        )
      },
    },
    {
      id: 'fee',
      header: 'Total / Due',
      align: 'end',
      sortable: true,
      sortValue: (a) => calcApplicationFinancials(a, state.payments).pendingDue,
      cell: (a) => {
        const fin = calcApplicationFinancials(a, state.payments)
        return (
          <div className="tabular-nums">
            <div className="font-semibold text-slate-900">{formatINR(fin.totalFee)}</div>
            <div className={`text-[11px] font-medium ${fin.pendingDue > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
              {fin.pendingDue > 0 ? `Due ${formatINR(fin.pendingDue)}` : 'Paid'}
            </div>
          </div>
        )
      },
    },
  ]

  const selectedCust = selected ? state.customers.find((c) => c.id === selected.customerId) : null
  const selectedSvc = selected ? state.services.find((s) => s.id === selected.serviceId) : null
  const selectedFin = selected ? calcApplicationFinancials(selected, state.payments) : null
  const selectedPayments = selected ? getApplicationPayments(state.payments, selected.id) : []

  return (
    <div className="space-y-5">
      <PageHeader
        title="Application Tracking"
        subtitle={`${filtered.length} applications shown • Switch between Table and Pipeline Board views`}
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'table' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <List className="h-3.5 w-3.5" /> Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'kanban' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Kanban className="h-3.5 w-3.5" /> Board
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('/applications/new')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <FilePlus2 className="h-4 w-4" /> New Application
            </button>
          </>
        }
      />

      {/* Search & Filters */}
      <search className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="erp-input pl-9"
            placeholder="Search app #, Ack #, customer..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select aria-label="Status filter" className="erp-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Statuses</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <select aria-label="Employee filter" className="erp-select" value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)}>
          <option value="ALL">All Employees</option>
          {state.employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.fullName}
            </option>
          ))}
        </select>
        <select aria-label="Follow-up filter" className="erp-select" value={followUpFilter} onChange={(e) => setFollowUpFilter(e.target.value)}>
          <option value="ALL">All Follow-up Dates</option>
          <option value="DUE_NOW">Overdue + Today</option>
          <option value="OVERDUE">Overdue Only</option>
          <option value="TODAY">Due Today Only</option>
        </select>
      </search>

      {viewMode === 'table' ? (
        <DataTable
          data={filtered}
          columns={columns}
          ariaLabel="Applications tracking table"
          onRowClick={(a) => setSelectedId(a.id)}
          emptyState={
            <EmptyState
              icon={<FileCheck2 className="h-6 w-6" />}
              title="No applications found"
              description="Clear your filters or create a new citizen service application."
            />
          }
        />
      ) : (
        <div className="flex gap-3.5 overflow-x-auto pb-4">
          {KANBAN_COLS.map((colStatus) => {
            const colApps = filtered.filter((a) => a.status === colStatus)
            return (
              <section
                key={colStatus}
                className="flex w-[275px] shrink-0 flex-col rounded-xl border border-slate-200 bg-slate-100/70"
              >
                <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
                  <span className="text-xs font-bold text-slate-800">{colStatus}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 tabular-nums shadow-xs">
                    {colApps.length}
                  </span>
                </div>
                <div className="flex-1 space-y-2.5 p-2.5">
                  {colApps.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-[11px] text-slate-400">
                      No items
                    </div>
                  ) : (
                    colApps.map((a) => {
                      const cust = state.customers.find((c) => c.id === a.customerId)
                      const svc = state.services.find((s) => s.id === a.serviceId)
                      const fin = calcApplicationFinancials(a, state.payments)
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setSelectedId(a.id)}
                          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xs transition hover:border-blue-300 hover:shadow-md"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-blue-600 tabular-nums">{a.appNumber}</span>
                            {a.priority === 'Urgent' && <Badge tone="rose">Urgent</Badge>}
                          </div>
                          <div className="mt-1 text-sm font-semibold text-slate-900">{cust?.fullName}</div>
                          <div className="truncate text-xs text-slate-500">{svc?.name}</div>
                          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] tabular-nums">
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <CalendarClock className="h-3 w-3" /> {formatDate(a.followUpDate)}
                            </span>
                            <span className={`font-bold ${fin.pendingDue > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                              {fin.pendingDue > 0 ? `Due ${formatINR(fin.pendingDue)}` : 'Paid'}
                            </span>
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              </section>
            )
          })}
        </div>
      )}

      {/* Application Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.appNumber ?? ''}
        subtitle={selected ? `${selectedCust?.fullName} • ${selectedSvc?.name}` : undefined}
        headerExtra={selected ? <StatusBadge status={selected.status} /> : undefined}
        wide
        footer={
          selected && selectedFin && (
            <>
              {selectedFin.pendingDue > 0 && (
                <button
                  type="button"
                  onClick={() => setPayModalAppId(selected.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CreditCard className="h-4 w-4" /> Collect Balance ({formatINR(selectedFin.pendingDue)})
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </>
          )
        }
      >
        {selected && selectedFin && (
          <div className="space-y-6">
            {/* Fee Breakdown */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs tabular-nums sm:grid-cols-4">
              <div>
                <div className="text-slate-500">Govt Fee</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">{formatINR(selectedFin.govtFee)}</div>
              </div>
              <div>
                <div className="text-slate-500">Service Charge</div>
                <div className="mt-0.5 text-sm font-bold text-slate-900">{formatINR(selectedFin.serviceCharge)}</div>
              </div>
              <div>
                <div className="text-slate-500">Paid (Net)</div>
                <div className="mt-0.5 text-sm font-bold text-emerald-700">{formatINR(selectedFin.totalPaid)}</div>
              </div>
              <div>
                <div className="text-slate-500">Pending Due</div>
                <div className="mt-0.5 text-sm font-bold text-amber-700">{formatINR(selectedFin.pendingDue)}</div>
              </div>
            </div>

            {/* Workflow Status Transition */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Update Status</div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateApplicationStatus(selected.id, st, undefined, ackInput)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      selected.status === st
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Follow-up, Staff & Ack No */}
            <div className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-3">
              <div>
                <label htmlFor="drw-fu" className="mb-1 block text-xs font-semibold text-slate-600">
                  Follow-up Date
                </label>
                <input
                  id="drw-fu"
                  type="date"
                  className="erp-input"
                  value={selected.followUpDate}
                  onChange={(e) => updateApplicationFollowUp(selected.id, e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="drw-emp" className="mb-1 block text-xs font-semibold text-slate-600">
                  Assigned Staff
                </label>
                <select
                  id="drw-emp"
                  className="erp-select"
                  value={selected.assignedTo}
                  onChange={(e) => updateApplicationFollowUp(selected.id, selected.followUpDate, e.target.value)}
                >
                  {state.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="drw-ack" className="mb-1 block text-xs font-semibold text-slate-600">
                  Govt Portal Ack No.
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="drw-ack"
                    type="text"
                    className="erp-input tabular-nums"
                    value={ackInput}
                    onChange={(e) => setAckInput(e.target.value)}
                    placeholder="Token / Ack"
                  />
                  <button
                    type="button"
                    onClick={() => updateApplicationStatus(selected.id, selected.status, undefined, ackInput.trim())}
                    className="rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>

            {/* Documents Checklist & Linked Vault Files */}
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Document Checklist</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {selected.docsChecklist.map((d) => (
                  <label
                    key={d.docType}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={d.received}
                      onChange={() => toggleApplicationDocCheck(selected.id, d.docType)}
                      className="h-4 w-4 rounded accent-emerald-600"
                    />
                    <span>{d.docType}</span>
                  </label>
                ))}
              </div>
              {(() => {
                const linkedDocs = state.documents.filter(
                  (doc) =>
                    doc.applicationId === selected.id ||
                    (doc.linkedApplicationIds ?? []).includes(selected.id),
                )
                if (linkedDocs.length === 0) return null
                return (
                  <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-xs">
                    <div className="mb-1.5 font-semibold text-blue-900">
                      Linked Vault Documents ({linkedDocs.length})
                    </div>
                    <div className="space-y-1">
                      {linkedDocs.map((ld) => (
                        <div key={ld.id} className="flex items-center justify-between gap-2">
                          <span className="truncate text-slate-700">
                            <strong>{ld.docType}</strong> — {ld.fileName}
                          </span>
                          <StatusBadge status={ld.status} />
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()}
            </div>

            {/* Linked Payments */}
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Payment Ledger ({selectedPayments.length})
              </h3>
              {selectedPayments.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {selectedPayments.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900 tabular-nums">{p.receiptNumber}</span>
                          <PaymentModeBadge mode={p.mode} />
                          {p.entryType !== 'Payment' && <StatusBadge status={p.entryType} />}
                          {p.isReversed && <Badge tone="rose">Reversed</Badge>}
                        </div>
                        <div className="mt-0.5 text-slate-500">{formatDateTime(p.paidAt)}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`font-bold tabular-nums ${p.amount < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                          {p.amount < 0 ? '-' : ''}
                          {formatINR(Math.abs(p.amount))}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewReceipt(p)}
                          className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          aria-label={`View receipt ${p.receiptNumber}`}
                        >
                          <Receipt className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notes Timeline */}
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Internal Notes</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!noteInput.trim()) return
                  addApplicationNote(selected.id, noteInput)
                  setNoteInput('')
                }}
                className="mb-3 flex gap-2"
              >
                <input
                  type="text"
                  className="erp-input"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add portal update or call note..."
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Send className="h-3.5 w-3.5" /> Add
                </button>
              </form>
              <div className="space-y-2">
                {selected.notes.length === 0 ? (
                  <p className="text-xs text-slate-400">No notes yet.</p>
                ) : (
                  [...selected.notes].reverse().map((n) => (
                    <div key={n.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                      <p className="text-slate-800">{n.text}</p>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {n.authorName} • {formatDateTime(n.createdAt)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <RecordPaymentModal
        open={Boolean(payModalAppId)}
        onClose={() => setPayModalAppId(null)}
        preselectedApplicationId={payModalAppId ?? undefined}
      />
      <ReceiptPreviewModal payment={previewReceipt} onClose={() => setPreviewReceipt(null)} />
    </div>
  )
}
