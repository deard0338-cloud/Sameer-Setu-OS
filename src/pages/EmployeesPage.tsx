import { Check, Edit3, Plus, ShieldCheck, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge, StatusBadge } from '../components/ui/Badge'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { useERP } from '../context/ERPContext'
import { formatDate, formatINR, getInitials, todayISO } from '../lib/format'
import { isValidIndianMobile } from '../lib/validation'
import type { Employee, EmployeeRole } from '../types/erp'

const AVATAR_COLORS = ['#1d4ed8', '#0f766e', '#7c3aed', '#b45309', '#be123c']

export function EmployeesPage() {
  const { state, addEmployee, updateEmployee } = useERP()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<EmployeeRole>('Operator')
  const [limit, setLimit] = useState('15000')
  const [active, setActive] = useState(true)
  const [error, setError] = useState('')

  const openCreate = () => {
    setEditing(null)
    setFullName('')
    setEmail('')
    setPhone('')
    setRole('Operator')
    setLimit('15000')
    setActive(true)
    setError('')
    setModalOpen(true)
  }

  const openEdit = (emp: Employee) => {
    setEditing(emp)
    setFullName(emp.fullName)
    setEmail(emp.email)
    setPhone(emp.phone)
    setRole(emp.role)
    setLimit(String(emp.dailyCashLimit))
    setActive(emp.active)
    setError('')
    setModalOpen(true)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (fullName.trim().length < 2) return setError('Full name is required.')
    if (!isValidIndianMobile(phone)) return setError('Valid 10-digit mobile required.')
    const perms = {
      canReversePayments: role === 'Admin',
      canCloseDay: role === 'Admin' || role === 'Senior Operator' || role === 'Accountant',
      canEditServices: role === 'Admin' || role === 'Senior Operator',
      canViewReports: role !== 'Operator',
      canManageEmployees: role === 'Admin',
    }
    if (editing) {
      updateEmployee(editing.id, {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.replace(/\D/g, ''),
        role,
        dailyCashLimit: Number(limit) || 15000,
        active,
        permissions: perms,
      })
    } else {
      addEmployee({
        fullName: fullName.trim(),
        email: email.trim() || `${fullName.trim().toLowerCase().replace(/\s+/g, '.')}@setukendra.example`,
        phone: phone.replace(/\D/g, ''),
        role,
        active,
        joinedAt: todayISO(),
        dailyCashLimit: Number(limit) || 15000,
        avatarColor: AVATAR_COLORS[state.employees.length % AVATAR_COLORS.length],
        permissions: perms,
      })
    }
    setModalOpen(false)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees & Roles"
        subtitle="Manage your 2–3 counter operators & owner • Prepared for Phase 2 Supabase Authentication & RLS"
        badge={<Badge tone="amber">DEMO MODE — No Live Auth</Badge>}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Employee
          </button>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <strong>DEMO MODE Security Notice:</strong> The employee switcher in the top header and the permission matrix below
          are <strong>frontend UI previews only</strong> — they are <strong>NOT real authentication or security</strong>.
          In Phase 2, Supabase Auth sessions and PostgreSQL Row Level Security (RLS) will enforce all access controls server-side.
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {state.employees.map((emp) => {
          const apps = state.applications.filter((a) => a.assignedTo === emp.id)
          const activeApps = apps.filter((a) => a.status !== 'Delivered' && a.status !== 'Rejected').length
          const todayColl = state.payments
            .filter((p) => p.collectedBy === emp.id && p.paidAt.slice(0, 10) === todayISO())
            .reduce((s, p) => s + p.amount, 0)
          return (
            <article key={emp.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: emp.avatarColor }}
                  >
                    {getInitials(emp.fullName)}
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">{emp.fullName}</h2>
                    <div className="text-xs text-slate-500">
                      {emp.code} • <Badge tone="blue" className="ml-0.5">{emp.role}</Badge>
                    </div>
                  </div>
                </div>
                <StatusBadge status={emp.active ? 'Active' : 'Inactive'} />
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                <div>Mobile: <strong className="text-slate-800 tabular-nums">{emp.phone}</strong></div>
                <div>Email: <strong className="text-slate-800">{emp.email}</strong></div>
                <div>Joined: <span className="tabular-nums">{formatDate(emp.joinedAt)}</span> • Cash Limit: <strong className="tabular-nums">{formatINR(emp.dailyCashLimit)}</strong></div>
                <div className="text-[11px] text-slate-400">Auth UUID: {emp.authUserId ?? 'Pending Phase 2 Supabase Auth'}</div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs tabular-nums">
                <div>
                  <div className="text-slate-500">Active Workload</div>
                  <div className="mt-0.5 text-base font-bold text-slate-900">{activeApps} apps</div>
                </div>
                <div>
                  <div className="text-slate-500">Today's Collection</div>
                  <div className="mt-0.5 text-base font-bold text-emerald-700">{formatINR(todayColl)}</div>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => openEdit(emp)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit Role & Details
                </button>
              </div>
            </article>
          )
        })}
      </div>

      {/* Role Permissions Matrix */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          <ShieldCheck className="h-4.5 w-4.5 text-blue-600" />
          <h2 className="text-sm font-bold text-slate-900">Permissions Matrix (Ready for Supabase Auth RLS)</h2>
        </div>
        <div tabIndex={0} role="region" aria-label="Employee permissions matrix" className="erp-table-wrapper">
          <table className="erp-table stack-mobile">
            <thead>
              <tr>
                <th scope="col">Employee</th>
                <th scope="col" className="!text-center">Reverse Payments</th>
                <th scope="col" className="!text-center">Close Day</th>
                <th scope="col" className="!text-center">Edit Services</th>
                <th scope="col" className="!text-center">View Reports</th>
                <th scope="col" className="!text-center">Manage Staff</th>
              </tr>
            </thead>
            <tbody>
              {state.employees.map((emp) => {
                const boolCell = (val: boolean) =>
                  val ? (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  ) : (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                      <X className="h-3.5 w-3.5" />
                    </span>
                  )
                return (
                  <tr key={emp.id}>
                    <th scope="row">
                      {emp.fullName}
                      <div className="text-[11px] font-normal text-slate-500">{emp.role}</div>
                    </th>
                    <td data-label="Reverse Payments" className="text-center">{boolCell(emp.permissions.canReversePayments)}</td>
                    <td data-label="Close Day" className="text-center">{boolCell(emp.permissions.canCloseDay)}</td>
                    <td data-label="Edit Services" className="text-center">{boolCell(emp.permissions.canEditServices)}</td>
                    <td data-label="View Reports" className="text-center">{boolCell(emp.permissions.canViewReports)}</td>
                    <td data-label="Manage Staff" className="text-center">{boolCell(emp.permissions.canManageEmployees)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.fullName}` : 'Add Center Employee'}
        subtitle="Role selection automatically assigns recommended ERP permission flags."
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">Cancel</button>
            <button type="submit" form="emp-form" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Save Employee</button>
          </>
        }
      >
        <form id="emp-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Full Name" htmlFor="emp-name" required>
              <input id="emp-name" type="text" className="erp-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </FormField>
            <FormField label="Role" htmlFor="emp-role">
              <select id="emp-role" className="erp-select" value={role} onChange={(e) => setRole(e.target.value as EmployeeRole)}>
                <option value="Admin">Admin</option>
                <option value="Senior Operator">Senior Operator</option>
                <option value="Operator">Operator</option>
                <option value="Accountant">Accountant</option>
              </select>
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Mobile" htmlFor="emp-phone" required>
              <input id="emp-phone" type="tel" inputMode="numeric" className="erp-input tabular-nums" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} />
            </FormField>
            <FormField label="Daily Cash Handling Limit (₹)" htmlFor="emp-lim">
              <input id="emp-lim" type="text" inputMode="numeric" className="erp-input tabular-nums" value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ''))} />
            </FormField>
          </div>
          <FormField label="Email" htmlFor="emp-email">
            <input id="emp-email" type="email" className="erp-input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 rounded accent-blue-600" />
            <span>Active employee account</span>
          </label>
          {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
        </form>
      </Modal>
    </div>
  )
}
