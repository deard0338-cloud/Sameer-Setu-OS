import { Plus, RotateCcw, Search, Wallet } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Badge, PaymentModeBadge, StatusBadge } from '../components/ui/Badge'
import { DataTable, type ColumnDef } from '../components/ui/DataTable'
import { EmptyState } from '../components/ui/EmptyState'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { useERP } from '../context/ERPContext'
import { formatDate, formatINR, todayISO } from '../lib/format'
import type { ExpenseCategory, ExpenseRecord, PaymentMode } from '../types/erp'

const EXP_CATEGORIES: ExpenseCategory[] = [
  'Rent',
  'Electricity',
  'Internet',
  'Printing & Stationery',
  'Portal Wallet Top-up',
  'Staff Salary',
  'Refreshments',
  'Maintenance',
  'Other',
]

export function ExpensesPage() {
  const { state, addExpense, reverseExpense } = useERP()
  const [query, setQuery] = useState('')
  const [catFilter, setCatFilter] = useState('ALL')
  const [modeFilter, setModeFilter] = useState('ALL')
  const [addOpen, setAddOpen] = useState(false)
  const [revTarget, setRevTarget] = useState<ExpenseRecord | null>(null)
  const [revReason, setRevReason] = useState('')

  const [date, setDate] = useState(todayISO())
  const [category, setCategory] = useState<ExpenseCategory>('Printing & Stationery')
  const [vendor, setVendor] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState<PaymentMode | 'Bank Transfer'>('Cash')
  const [refNo, setRefNo] = useState('')
  const [error, setError] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.expenses.filter((e) => {
      if (catFilter !== 'ALL' && e.category !== catFilter) return false
      if (modeFilter !== 'ALL' && e.mode !== modeFilter) return false
      if (!q) return true
      return (
        e.expenseNo.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.vendor.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      )
    })
  }, [state.expenses, query, catFilter, modeFilter])

  const totals = useMemo(() => {
    const net = filtered.reduce((s, e) => s + e.amount, 0)
    const cash = filtered.filter((e) => e.mode === 'Cash').reduce((s, e) => s + e.amount, 0)
    const wallet = filtered.filter((e) => e.category === 'Portal Wallet Top-up').reduce((s, e) => s + e.amount, 0)
    return { net, cash, wallet }
  }, [filtered])

  const handleAdd = (e: FormEvent) => {
    e.preventDefault()
    const num = Number(amount)
    if (!vendor.trim()) return setError('Vendor name is required.')
    if (!description.trim()) return setError('Description is required.')
    if (!Number.isFinite(num) || num <= 0) return setError('Enter a valid amount > ₹0.')
    addExpense({ date, category, vendor: vendor.trim(), description: description.trim(), amount: num, mode, referenceNo: refNo.trim() || undefined })
    setAddOpen(false)
    setVendor('')
    setDescription('')
    setAmount('')
    setRefNo('')
    setError('')
  }

  const columns: ColumnDef<ExpenseRecord>[] = [
    {
      id: 'no',
      header: 'Expense No.',
      rowHeader: true,
      sortable: true,
      sortValue: (e) => e.expenseNo,
      cell: (e) => (
        <div>
          <div className="flex items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
            {e.expenseNo}
            {e.isReversed && <Badge tone="rose">Reversed</Badge>}
            {e.entryType === 'Reversal' && <StatusBadge status="Reversal" />}
          </div>
          <div className="text-[11px] font-normal text-slate-500 tabular-nums">{formatDate(e.date)}</div>
        </div>
      ),
    },
    {
      id: 'cat',
      header: 'Category',
      sortable: true,
      sortValue: (e) => e.category,
      cell: (e) => <Badge tone="slate">{e.category}</Badge>,
    },
    {
      id: 'desc',
      header: 'Vendor & Description',
      cell: (e) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800">{e.vendor}</div>
          <div className="max-w-xs truncate text-slate-500">{e.description}</div>
        </div>
      ),
    },
    {
      id: 'mode',
      header: 'Payment Mode',
      cell: (e) => <PaymentModeBadge mode={e.mode} />,
    },
    {
      id: 'amount',
      header: 'Amount',
      align: 'end',
      sortable: true,
      sortValue: (e) => e.amount,
      cell: (e) => (
        <span className={`font-bold tabular-nums ${e.amount < 0 ? 'text-emerald-700' : 'text-slate-900'}`}>
          {e.amount < 0 ? `+${formatINR(Math.abs(e.amount))}` : formatINR(e.amount)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Action',
      align: 'end',
      cell: (e) =>
        e.entryType === 'Expense' && !e.isReversed ? (
          <button
            type="button"
            onClick={() => {
              setRevTarget(e)
              setRevReason('')
            }}
            className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"
            title="Reverse Expense"
            aria-label={`Reverse ${e.expenseNo}`}
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        ) : null,
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expenses"
        subtitle="Track operational center expenses & MahaOnline wallet top-ups • Cash expenses auto-post to Cash Book"
        actions={
          <button
            type="button"
            onClick={() => {
              setError('')
              setAddOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Expense
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Net Operational Expenses" value={formatINR(totals.net)} accent="rose" icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Paid via Cash Drawer" value={formatINR(totals.cash)} sublabel="Deducted from Cash Book" accent="amber" />
        <StatCard label="Portal Wallet Top-ups" value={formatINR(totals.wallet)} sublabel="Govt portal float recharge" accent="blue" />
      </div>

      <search className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input type="search" className="erp-input pl-9" placeholder="Search vendor, description, expense #..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select aria-label="Category filter" className="erp-select sm:w-52" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="ALL">All Categories</option>
          {EXP_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Mode filter" className="erp-select sm:w-44" value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
          <option value="ALL">All Modes</option>
          <option value="Cash">Cash</option>
          <option value="Google Pay">Google Pay</option>
          <option value="PhonePe">PhonePe</option>
          <option value="Other UPI">Other UPI</option>
          <option value="Bank Transfer">Bank Transfer</option>
        </select>
      </search>

      <DataTable
        data={filtered}
        columns={columns}
        ariaLabel="Expenses table"
        emptyState={<EmptyState icon={<Wallet className="h-6 w-6" />} title="No expenses match" description="Try clearing filters or record a new expense." />}
      />

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Record Expense"
        subtitle="Cash mode automatically deducts from the selected date's Cash Book ledger."
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">Cancel</button>
            <button type="submit" form="exp-add-form" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Save Expense</button>
          </>
        }
      >
        <form id="exp-add-form" onSubmit={handleAdd} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Date" htmlFor="exp-date">
              <input id="exp-date" type="date" className="erp-input" value={date} onChange={(e) => setDate(e.target.value)} />
            </FormField>
            <FormField label="Category" htmlFor="exp-cat">
              <select id="exp-cat" className="erp-select" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
                {EXP_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Vendor / Payee" htmlFor="exp-vendor" required>
              <input id="exp-vendor" type="text" className="erp-input" value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="e.g. Shree Stationers" />
            </FormField>
            <FormField label="Amount (₹)" htmlFor="exp-amt" required>
              <input id="exp-amt" type="text" inputMode="decimal" className="erp-input tabular-nums" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Payment Mode" htmlFor="exp-mode">
              <select id="exp-mode" className="erp-select" value={mode} onChange={(e) => setMode(e.target.value as PaymentMode | 'Bank Transfer')}>
                <option value="Cash">Cash</option>
                <option value="Google Pay">Google Pay</option>
                <option value="PhonePe">PhonePe</option>
                <option value="Other UPI">Other UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </FormField>
            <FormField label="Ref / Bill No." htmlFor="exp-ref">
              <input id="exp-ref" type="text" className="erp-input" value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="Optional bill/UTR" />
            </FormField>
          </div>
          <FormField label="Description" htmlFor="exp-desc" required error={error}>
            <textarea id="exp-desc" rows={2} className="erp-textarea" value={description} onChange={(e) => { setDescription(e.target.value); setError('') }} placeholder="What was this expense for?" />
          </FormField>
        </form>
      </Modal>

      <Modal
        open={Boolean(revTarget)}
        onClose={() => setRevTarget(null)}
        title={`Reverse Expense — ${revTarget?.expenseNo ?? ''}`}
        subtitle="Posts an offsetting reversal entry instead of deleting the original expense."
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setRevTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">Cancel</button>
            <button
              type="button"
              onClick={() => {
                if (revTarget && revReason.trim().length >= 3) {
                  reverseExpense(revTarget.id, revReason.trim())
                  setRevTarget(null)
                }
              }}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Confirm Reversal
            </button>
          </>
        }
      >
        <FormField label="Reversal Reason" htmlFor="exp-rev-r" required>
          <textarea id="exp-rev-r" rows={3} className="erp-textarea" value={revReason} onChange={(e) => setRevReason(e.target.value)} placeholder="Reason for reversing this expense..." />
        </FormField>
      </Modal>
    </div>
  )
}
