import { AlertCircle, AlertTriangle, ArrowRight, Bell, CheckCheck, Info } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '../components/ui/Badge'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Tabs } from '../components/ui/Tabs'
import { useERP } from '../context/ERPContext'
import { formatDateTime } from '../lib/format'

export function NotificationsPage() {
  const { state, markNotificationRead, markAllNotificationsRead } = useERP()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<'all' | 'unread' | 'critical'>('all')

  const filtered = useMemo(() => {
    return state.notifications.filter((n) => {
      if (filter === 'unread') return !n.read
      if (filter === 'critical') return n.severity === 'critical' || n.severity === 'warning'
      return true
    })
  }, [state.notifications, filter])

  const unreadCount = state.notifications.filter((n) => !n.read).length

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        subtitle="Operational alerts & Phase 3 automation channel readiness (WhatsApp / Email via n8n Cloud)"
        actions={
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        }
      />

      <Tabs
        ariaLabel="Notification filters"
        active={filter}
        onChange={setFilter}
        tabs={[
          { id: 'all', label: 'All Alerts', count: state.notifications.length },
          { id: 'unread', label: 'Unread', count: unreadCount },
          {
            id: 'critical',
            label: 'Warnings & Critical',
            count: state.notifications.filter((n) => n.severity === 'critical' || n.severity === 'warning').length,
          },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="You're all caught up"
          description="No notifications match this filter."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const icon =
              n.severity === 'critical' ? (
                <AlertCircle className="h-5 w-5 text-rose-600" />
              ) : n.severity === 'warning' ? (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              ) : (
                <Info className="h-5 w-5 text-blue-600" />
              )
            return (
              <article
                key={n.id}
                className={`flex flex-col gap-3 rounded-xl border p-4 shadow-xs transition sm:flex-row sm:items-center sm:justify-between ${
                  n.read ? 'border-slate-200 bg-white' : 'border-blue-200 bg-blue-50/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">{icon}</div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read && <span className="h-2 w-2 rounded-full bg-blue-600" aria-label="Unread" />}
                      <h2 className="text-sm font-bold text-slate-900">{n.title}</h2>
                      <Badge tone={n.severity === 'critical' ? 'rose' : n.severity === 'warning' ? 'amber' : 'slate'}>
                        {n.type}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span className="tabular-nums">{formatDateTime(n.createdAt)}</span>
                      <span>•</span>
                      <span>Channels: {n.channelReadiness.join(', ')}</span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Mark Read
                    </button>
                  )}
                  {n.relatedRoute && (
                    <button
                      type="button"
                      onClick={() => {
                        markNotificationRead(n.id)
                        navigate(n.relatedRoute!)
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Open <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
