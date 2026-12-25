import { Eye, History, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '../components/ui/Badge'
import { DataTable, type ColumnDef } from '../components/ui/DataTable'
import { Drawer } from '../components/ui/Drawer'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { useERP } from '../context/ERPContext'
import { formatDateTime } from '../lib/format'
import type { AuditLog } from '../types/erp'

export function AuditLogsPage() {
  const { state } = useERP()
  const [query, setQuery] = useState('')
  const [entityFilter, setEntityFilter] = useState('ALL')
  const [actionFilter, setActionFilter] = useState('ALL')
  const [selected, setSelected] = useState<AuditLog | null>(null)

  const entityTypes = useMemo(
    () => [...new Set(state.auditLogs.map((a) => a.entityType))].sort(),
    [state.auditLogs],
  )
  const actions = useMemo(
    () => [...new Set(state.auditLogs.map((a) => a.action))].sort(),
    [state.auditLogs],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.auditLogs.filter((a) => {
      if (entityFilter !== 'ALL' && a.entityType !== entityFilter) return false
      if (actionFilter !== 'ALL' && a.action !== actionFilter) return false
      if (!q) return true
      return (
        a.summary.toLowerCase().includes(q) ||
        a.actorName.toLowerCase().includes(q) ||
        a.entityId.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q)
      )
    })
  }, [state.auditLogs, query, entityFilter, actionFilter])

  const columns: ColumnDef<AuditLog>[] = [
    {
      id: 'time',
      header: 'Timestamp',
      rowHeader: true,
      sortable: true,
      sortValue: (a) => a.timestamp,
      cell: (a) => (
        <div>
          <div className="text-xs font-semibold text-slate-900 tabular-nums">{formatDateTime(a.timestamp)}</div>
          <div className="text-[11px] font-normal text-slate-500">{a.actorName}</div>
        </div>
      ),
    },
    {
      id: 'action',
      header: 'Action',
      sortable: true,
      sortValue: (a) => a.action,
      cell: (a) => (
        <Badge
          tone={
            a.action === 'REVERSAL_CREATED' || a.action === 'RECONCILE_DISPUTE'
              ? 'rose'
              : a.action === 'ADJUSTMENT_CREATED'
                ? 'amber'
                : a.action === 'DAY_CLOSED' || a.action === 'RECONCILE_MATCH'
                  ? 'emerald'
                  : 'blue'
          }
        >
          {a.action}
        </Badge>
      ),
    },
    {
      id: 'entity',
      header: 'Entity',
      cell: (a) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800">{a.entityType}</div>
          <div className="text-slate-500 tabular-nums">{a.entityId}</div>
        </div>
      ),
    },
    {
      id: 'summary',
      header: 'Event Summary',
      cell: (a) => <p className="max-w-md text-xs text-slate-700">{a.summary}</p>,
    },
    {
      id: 'inspect',
      header: 'Diff',
      align: 'end',
      cell: (a) => (
        <button
          type="button"
          onClick={() => setSelected(a)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Eye className="h-3.5 w-3.5" /> Inspect
        </button>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Logs"
        subtitle="Immutable chronological trail of creations, status updates, payments, reversals, closings & settings"
      />

      <search className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="erp-input pl-9"
            placeholder="Search actor, summary, entity ID, or action..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select aria-label="Entity filter" className="erp-select sm:w-44" value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)}>
          <option value="ALL">All Entities</option>
          {entityTypes.map((et) => <option key={et} value={et}>{et}</option>)}
        </select>
        <select aria-label="Action filter" className="erp-select sm:w-48" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
          <option value="ALL">All Actions</option>
          {actions.map((act) => <option key={act} value={act}>{act}</option>)}
        </select>
      </search>

      <DataTable
        data={filtered}
        columns={columns}
        ariaLabel="System audit logs"
        onRowClick={(a) => setSelected(a)}
        emptyState={<EmptyState icon={<History className="h-6 w-6" />} title="No audit logs found" description="Adjust your search or filters." />}
      />

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Audit Event — ${selected?.action ?? ''}`}
        subtitle={selected ? `${selected.actorName} • ${formatDateTime(selected.timestamp)}` : undefined}
      >
        {selected && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
              {selected.summary}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-400">Entity Type</div>
                <div className="mt-0.5 font-semibold text-slate-900">{selected.entityType}</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-slate-400">Entity ID</div>
                <div className="mt-0.5 font-semibold text-slate-900 tabular-nums">{selected.entityId}</div>
              </div>
            </div>
            {selected.before && (
              <div>
                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Before Snapshot</h3>
                <pre className="overflow-x-auto rounded-xl border border-rose-200 bg-rose-50/70 p-3 font-mono text-xs text-rose-900">
                  {JSON.stringify(selected.before, null, 2)}
                </pre>
              </div>
            )}
            {selected.after && (
              <div>
                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">After Snapshot</h3>
                <pre className="overflow-x-auto rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 font-mono text-xs text-emerald-900">
                  {JSON.stringify(selected.after, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  )
}
