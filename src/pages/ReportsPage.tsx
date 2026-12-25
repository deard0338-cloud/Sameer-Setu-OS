import { Download } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { Tabs } from '../components/ui/Tabs'
import { useERP } from '../context/ERPContext'
import { exportToCSV, formatINR } from '../lib/format'
import { calcApplicationFinancials } from '../services/erpCalculations'

type ReportTab = 'financial' | 'services' | 'modes' | 'employees' | 'dues'

export function ReportsPage() {
  const { state } = useERP()
  const [tab, setTab] = useState<ReportTab>('financial')

  const finSummary = useMemo(() => {
    const totalCollected = state.payments.reduce((s, p) => s + p.amount, 0)
    const govtFeeCollected = state.payments.reduce((s, p) => s + p.govtFeePortion, 0)
    const serviceRevenue = state.payments.reduce((s, p) => s + p.serviceChargePortion, 0)
    const totalExpenses = state.expenses.reduce((s, e) => s + e.amount, 0)
    const netProfit = serviceRevenue - totalExpenses
    const reversals = state.payments
      .filter((p) => p.entryType === 'Reversal')
      .reduce((s, p) => s + Math.abs(p.amount), 0)
    return { totalCollected, govtFeeCollected, serviceRevenue, totalExpenses, netProfit, reversals }
  }, [state.payments, state.expenses])

  const servicePerf = useMemo(() => {
    const map = new Map<string, { id: string; name: string; category: string; count: number; govt: number; service: number; collected: number }>()
    for (const app of state.applications) {
      const svc = state.services.find((s) => s.id === app.serviceId)
      if (!svc) continue
      const fin = calcApplicationFinancials(app, state.payments)
      const prev = map.get(svc.id) ?? { id: svc.id, name: svc.name, category: svc.category, count: 0, govt: 0, service: 0, collected: 0 }
      prev.count += 1
      prev.govt += app.govtFee
      prev.service += Math.max(0, app.serviceCharge - app.discount)
      prev.collected += fin.totalPaid
      map.set(svc.id, prev)
    }
    return [...map.values()].sort((a, b) => b.service - a.service)
  }, [state.applications, state.services, state.payments])

  const modeSummary = useMemo(() => {
    const modes = ['Cash', 'Google Pay', 'PhonePe', 'Other UPI'] as const
    return modes.map((mode) => {
      const list = state.payments.filter((p) => p.mode === mode)
      const gross = list.filter((p) => p.amount > 0).reduce((s, p) => s + p.amount, 0)
      const rev = list.filter((p) => p.amount < 0).reduce((s, p) => s + Math.abs(p.amount), 0)
      return { mode, count: list.length, gross, reversals: rev, net: gross - rev }
    })
  }, [state.payments])

  const empPerf = useMemo(() => {
    return state.employees.map((emp) => {
      const apps = state.applications.filter((a) => a.assignedTo === emp.id)
      const delivered = apps.filter((a) => a.status === 'Delivered').length
      const collected = state.payments.filter((p) => p.collectedBy === emp.id).reduce((s, p) => s + p.amount, 0)
      return { id: emp.id, name: emp.fullName, role: emp.role, totalApps: apps.length, delivered, active: apps.length - delivered, collected }
    })
  }, [state.employees, state.applications, state.payments])

  const duesAgeing = useMemo(() => {
    const buckets = ['0–7 days', '8–15 days', '16–30 days', '30+ days'] as const
    return buckets.map((bucket) => {
      let count = 0
      let total = 0
      for (const app of state.applications) {
        const fin = calcApplicationFinancials(app, state.payments)
        if (fin.pendingDue > 0 && fin.ageingBucket === bucket) {
          count += 1
          total += fin.pendingDue
        }
      }
      return { bucket, count, total }
    })
  }, [state.applications, state.payments])

  const handleExport = () => {
    if (tab === 'services') {
      exportToCSV('service-performance-report.csv', ['Service', 'Category', 'Applications', 'Govt Fee Billed', 'Service Charge Billed', 'Net Collected'], servicePerf.map((r) => [r.name, r.category, r.count, r.govt, r.service, r.collected]))
    } else if (tab === 'modes') {
      exportToCSV('payment-mode-report.csv', ['Mode', 'Count', 'Gross In', 'Reversals', 'Net'], modeSummary.map((r) => [r.mode, r.count, r.gross, r.reversals, r.net]))
    } else if (tab === 'employees') {
      exportToCSV('employee-productivity-report.csv', ['Employee', 'Role', 'Total Apps', 'Delivered', 'Active', 'Collected'], empPerf.map((r) => [r.name, r.role, r.totalApps, r.delivered, r.active, r.collected]))
    } else if (tab === 'dues') {
      exportToCSV('dues-ageing-report.csv', ['Ageing Bucket', 'Count', 'Pending Total'], duesAgeing.map((r) => [r.bucket, r.count, r.total]))
    } else {
      exportToCSV('financial-summary-report.csv', ['Metric', 'Amount'], [
        ['Total Collected (Net)', finSummary.totalCollected],
        ['Govt Fee Pass-through', finSummary.govtFeeCollected],
        ['Service Charge Revenue', finSummary.serviceRevenue],
        ['Operational Expenses', finSummary.totalExpenses],
        ['Net Operating Margin', finSummary.netProfit],
        ['Total Reversals', finSummary.reversals],
      ])
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Separates statutory government pass-through fees from true Setu service revenue"
        actions={
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Export Current Report CSV
          </button>
        }
      />

      <Tabs
        ariaLabel="Report sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'financial', label: 'Financial Summary' },
          { id: 'services', label: 'Service Performance' },
          { id: 'modes', label: 'Payment Modes' },
          { id: 'employees', label: 'Employee Productivity' },
          { id: 'dues', label: 'Dues Ageing' },
        ]}
      />

      {tab === 'financial' && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Gross Net Collection" value={formatINR(finSummary.totalCollected)} sublabel="Govt + Service (net of reversals)" accent="blue" />
            <StatCard label="Govt Fee Pass-Through" value={formatINR(finSummary.govtFeeCollected)} sublabel="Remitted to portals (not profit)" accent="slate" />
            <StatCard label="Service Charge Revenue" value={formatINR(finSummary.serviceRevenue)} sublabel="Core earned income" accent="emerald" />
            <StatCard
              label="Net Operating Margin"
              value={formatINR(finSummary.netProfit)}
              sublabel={`Expenses: ${formatINR(finSummary.totalExpenses)}`}
              accent={finSummary.netProfit >= 0 ? 'emerald' : 'rose'}
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Revenue vs Expenses Overview</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    { name: 'Total Collected', amount: finSummary.totalCollected },
                    { name: 'Govt Fees', amount: finSummary.govtFeeCollected },
                    { name: 'Service Revenue', amount: finSummary.serviceRevenue },
                    { name: 'Expenses', amount: finSummary.totalExpenses },
                    { name: 'Reversals', amount: finSummary.reversals },
                  ]}
                  margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                  <Bar dataKey="amount" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'services' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div tabIndex={0} role="region" aria-label="Service performance report" className="erp-table-wrapper">
            <table className="erp-table stack-mobile">
              <thead>
                <tr>
                  <th scope="col">Service</th>
                  <th scope="col">Category</th>
                  <th scope="col" className="!text-center">Apps</th>
                  <th scope="col" className="!text-end">Govt Fee</th>
                  <th scope="col" className="!text-end">Service Rev</th>
                  <th scope="col" className="!text-end">Net Collected</th>
                </tr>
              </thead>
              <tbody>
                {servicePerf.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.name}</th>
                    <td data-label="Category" className="text-xs text-slate-600">{r.category}</td>
                    <td data-label="Apps" className="text-center font-semibold tabular-nums">{r.count}</td>
                    <td data-label="Govt Fee" className="text-end tabular-nums">{formatINR(r.govt)}</td>
                    <td data-label="Service Rev" className="text-end font-semibold text-emerald-700 tabular-nums">{formatINR(r.service)}</td>
                    <td data-label="Collected" className="text-end font-bold text-slate-900 tabular-nums">{formatINR(r.collected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'modes' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Net Collection by Payment Mode</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modeSummary}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="mode" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                  <Bar dataKey="net" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div tabIndex={0} role="region" aria-label="Payment mode summary" className="erp-table-wrapper">
              <table className="erp-table stack-mobile">
                <thead>
                  <tr>
                    <th scope="col">Mode</th>
                    <th scope="col" className="!text-center">Txns</th>
                    <th scope="col" className="!text-end">Gross</th>
                    <th scope="col" className="!text-end">Reversals</th>
                    <th scope="col" className="!text-end">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {modeSummary.map((r) => (
                    <tr key={r.mode}>
                      <th scope="row">{r.mode}</th>
                      <td data-label="Txns" className="text-center tabular-nums">{r.count}</td>
                      <td data-label="Gross" className="text-end tabular-nums">{formatINR(r.gross)}</td>
                      <td data-label="Reversals" className="text-end text-rose-600 tabular-nums">{formatINR(r.reversals)}</td>
                      <td data-label="Net" className="text-end font-bold text-slate-900 tabular-nums">{formatINR(r.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'employees' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div tabIndex={0} role="region" aria-label="Employee productivity" className="erp-table-wrapper">
            <table className="erp-table stack-mobile">
              <thead>
                <tr>
                  <th scope="col">Employee</th>
                  <th scope="col">Role</th>
                  <th scope="col" className="!text-center">Total Apps</th>
                  <th scope="col" className="!text-center">Active</th>
                  <th scope="col" className="!text-center">Delivered</th>
                  <th scope="col" className="!text-end">Collected (Net)</th>
                </tr>
              </thead>
              <tbody>
                {empPerf.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.name}</th>
                    <td data-label="Role" className="text-xs text-slate-600">{r.role}</td>
                    <td data-label="Total Apps" className="text-center font-semibold tabular-nums">{r.totalApps}</td>
                    <td data-label="Active" className="text-center text-blue-700 tabular-nums">{r.active}</td>
                    <td data-label="Delivered" className="text-center text-emerald-700 tabular-nums">{r.delivered}</td>
                    <td data-label="Collected" className="text-end font-bold text-slate-900 tabular-nums">{formatINR(r.collected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'dues' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-sm font-bold text-slate-900">Pending Dues Ageing Buckets</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={duesAgeing}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="bucket" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val: unknown) => formatINR(Number(val))} />
                <Bar dataKey="total" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  )
}
