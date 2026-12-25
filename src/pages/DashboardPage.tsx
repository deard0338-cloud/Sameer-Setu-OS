import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  FilePlus2,
  Smartphone,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PaymentModeBadge, StatusBadge } from '../components/ui/Badge'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { useERP } from '../context/ERPContext'
import { addDaysISO, formatDate, formatINR, todayISO } from '../lib/format'
import {
  calcApplicationFinancials,
  calcDayCashSummary,
  calcDayCollectionBreakdown,
  calcTotalPendingDues,
} from '../services/erpCalculations'

const PIE_COLORS = ['#10b981', '#2563eb', '#7c3aed', '#0d9488']

export function DashboardPage() {
  const { state } = useERP()
  const navigate = useNavigate()
  const today = todayISO()

  const metrics = useMemo(() => {
    const todayColl = calcDayCollectionBreakdown(state.payments, today)
    const todayCash = calcDayCashSummary(state, today)
    const dues = calcTotalPendingDues(state)
    const activeApps = state.applications.filter(
      (a) => a.status !== 'Delivered' && a.status !== 'Rejected',
    ).length
    const readyCount = state.applications.filter((a) => a.status === 'Ready').length
    const followUpsDue = state.applications.filter(
      (a) => a.status !== 'Delivered' && a.status !== 'Rejected' && a.followUpDate <= today,
    )
    const unmatchedUpi = state.upiSettlements.filter((u) => u.status !== 'Matched').length
    const dayClosed = state.dailyClosings.some((d) => d.date === today)
    const todayExpenses = state.expenses
      .filter((e) => e.date === today && !e.isReversed)
      .reduce((s, e) => s + e.amount, 0)

    return { todayColl, todayCash, dues, activeApps, readyCount, followUpsDue, unmatchedUpi, dayClosed, todayExpenses }
  }, [state, today])

  // 7-day collection trend (Govt Fee vs Service Charge)
  const sevenDayData = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDaysISO(today, i - 6)
      const coll = calcDayCollectionBreakdown(state.payments, date)
      return {
        label: new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(
          new Date(`${date}T00:00:00`),
        ),
        govtFee: Math.max(0, coll.govtFees),
        serviceCharge: Math.max(0, coll.serviceCharges),
        total: Math.max(0, coll.total),
      }
    })
  }, [state.payments, today])

  const paymentSplitData = useMemo(() => {
    const totals = { Cash: 0, 'Google Pay': 0, PhonePe: 0, 'Other UPI': 0 }
    for (const p of state.payments) {
      totals[p.mode] = (totals[p.mode] ?? 0) + p.amount
    }
    return Object.entries(totals)
      .map(([name, value]) => ({ name, value: Math.max(0, value) }))
      .filter((d) => d.value > 0)
  }, [state.payments])

  const pipelineCounts = useMemo(() => {
    const order = ['New', 'Docs Pending', 'Submitted', 'In Process', 'Ready', 'On Hold', 'Delivered'] as const
    return order.map((status) => ({
      status,
      count: state.applications.filter((a) => a.status === status).length,
    }))
  }, [state.applications])

  const recentPayments = useMemo(() => state.payments.slice(0, 6), [state.payments])

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good day, ${state.employees.find((e) => e.id === state.activeEmployeeId)?.fullName.split(' ')[0] ?? 'Team'}`}
        subtitle={`${state.settings.centerName} (${state.settings.centerCode}) • Operational snapshot for ${formatDate(today)}${state.settings.isDemoProfile ? ' • Sample demo center profile (update in Settings)' : ''}`}
        badge={
          metrics.dayClosed ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Today Closed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              <CalendarClock className="h-3.5 w-3.5" /> Day Open
            </span>
          )
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/customers', { state: { openNew: true } })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <UserPlus className="h-4 w-4" /> Add Customer
            </button>
            <button
              type="button"
              onClick={() => navigate('/daily-closing')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Wallet className="h-4 w-4" /> Daily Closing
            </button>
            <button
              type="button"
              onClick={() => navigate('/applications/new')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
            >
              <FilePlus2 className="h-4 w-4" /> New Application
            </button>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Today's Collection"
          value={formatINR(metrics.todayColl.total)}
          sublabel={`Govt ${formatINR(metrics.todayColl.govtFees)} • Service ${formatINR(metrics.todayColl.serviceCharges)}`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="emerald"
          onClick={() => navigate('/payments')}
        />
        <StatCard
          label="Active Applications"
          value={metrics.activeApps}
          sublabel={`${metrics.readyCount} ready for customer delivery`}
          icon={<FileCheck2 className="h-5 w-5" />}
          accent="blue"
          onClick={() => navigate('/applications')}
        />
        <StatCard
          label="Total Pending Dues"
          value={formatINR(metrics.dues.totalDue)}
          sublabel={`${metrics.dues.count} applications • Govt ${formatINR(metrics.dues.govtFeeDue)}`}
          icon={<AlertCircle className="h-5 w-5" />}
          accent="amber"
          onClick={() => navigate('/dues')}
        />
        <StatCard
          label="Expected Cash in Drawer"
          value={formatINR(metrics.todayCash.expectedCash)}
          sublabel={`In ${formatINR(metrics.todayCash.cashReceipts)} • Out ${formatINR(metrics.todayCash.cashExpenses + metrics.todayCash.cashRefunds)}`}
          icon={<Banknote className="h-5 w-5" />}
          accent="violet"
          onClick={() => navigate('/cash-book')}
        />
      </div>

      {/* Secondary Operational Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate('/applications')}
          className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-left transition hover:bg-amber-50"
        >
          <div>
            <div className="text-xs font-semibold text-amber-800">Follow-ups Due / Overdue</div>
            <div className="mt-0.5 text-lg font-bold text-amber-950 tabular-nums">{metrics.followUpsDue.length} apps</div>
          </div>
          <CalendarClock className="h-5 w-5 text-amber-600" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/upi-reconciliation')}
          className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-left transition hover:bg-blue-50"
        >
          <div>
            <div className="text-xs font-semibold text-blue-800">UPI Pending Reconciliation</div>
            <div className="mt-0.5 text-lg font-bold text-blue-950 tabular-nums">{metrics.unmatchedUpi} entries</div>
          </div>
          <Smartphone className="h-5 w-5 text-blue-600" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/expenses')}
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:bg-slate-50"
        >
          <div>
            <div className="text-xs font-semibold text-slate-600">Today's Expenses</div>
            <div className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">{formatINR(metrics.todayExpenses)}</div>
          </div>
          <Wallet className="h-5 w-5 text-slate-500" />
        </button>
      </div>

      {/* Charts Row */}
      <div className="grid gap-5 xl:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">7-Day Collection Breakdown</h2>
              <p className="text-xs text-slate-500">Government fees (pass-through) vs Setu service charges</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" /> Govt Fees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Service Charges
              </span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sevenDayData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: unknown) => formatINR(Number(value))}
                  contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Bar dataKey="govtFee" stackId="a" name="Govt Fee" fill="#2563eb" radius={[0, 0, 0, 0]} />
                <Bar dataKey="serviceCharge" stackId="a" name="Service Charge" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900">Net Payment Mode Share</h2>
          <p className="text-xs text-slate-500">All recorded active receipts (net of reversals)</p>
          <div className="mt-2 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentSplitData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={3}
                >
                  {paymentSplitData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown) => formatINR(Number(value))}
                  contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {paymentSplitData.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {item.name}
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">{formatINR(item.value)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Pipeline Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Application Pipeline Snapshot</h2>
          <button
            type="button"
            onClick={() => navigate('/applications')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            Open Tracker <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {pipelineCounts.map((p) => (
            <button
              key={p.status}
              type="button"
              onClick={() => navigate('/applications', { state: { statusFilter: p.status } })}
              className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-3 text-left transition hover:border-blue-300 hover:bg-blue-50/50"
            >
              <div className="truncate text-[11px] font-medium text-slate-500">{p.status}</div>
              <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">{p.count}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Follow-ups & Recent Payments */}
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Action Required: Follow-ups Due</h2>
              <p className="text-xs text-slate-500">Applications due today or overdue for update</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/applications')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {metrics.followUpsDue.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">All follow-ups are up to date!</div>
            ) : (
              metrics.followUpsDue.slice(0, 6).map((app) => {
                const cust = state.customers.find((c) => c.id === app.customerId)
                const svc = state.services.find((s) => s.id === app.serviceId)
                const fin = calcApplicationFinancials(app, state.payments)
                const isOverdue = app.followUpDate < today
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => navigate('/applications', { state: { openAppId: app.id } })}
                    className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3 text-left transition hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{cust?.fullName}</span>
                        <StatusBadge status={app.status} />
                      </div>
                      <div className="mt-0.5 truncate text-xs text-slate-500">
                        {app.appNumber} • {svc?.name}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-xs font-semibold tabular-nums ${isOverdue ? 'text-rose-600' : 'text-amber-700'}`}>
                        {isOverdue ? 'Overdue: ' : 'Today: '}
                        {formatDate(app.followUpDate)}
                      </div>
                      {fin.pendingDue > 0 && (
                        <div className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums">
                          Due {formatINR(fin.pendingDue)}
                        </div>
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Recent Transactions</h2>
              <p className="text-xs text-slate-500">Latest receipts, reversals & adjustments</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/payments')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Ledger
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentPayments.map((p) => {
              const cust = state.customers.find((c) => c.id === p.customerId)
              return (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 tabular-nums">{p.receiptNumber}</span>
                      <PaymentModeBadge mode={p.mode} />
                      {p.entryType !== 'Payment' && <StatusBadge status={p.entryType} />}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-500">
                      {cust?.fullName} • {formatDate(p.paidAt)}
                    </div>
                  </div>
                  <div className={`text-sm font-bold tabular-nums ${p.amount < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                    {p.amount < 0 ? '-' : '+'}
                    {formatINR(Math.abs(p.amount))}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
