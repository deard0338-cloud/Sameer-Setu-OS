import { Briefcase, Clock, Edit3, FilePlus2, Plus, Search } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, StatusBadge } from '../components/ui/Badge'
import { DataTable, type ColumnDef } from '../components/ui/DataTable'
import { EmptyState } from '../components/ui/EmptyState'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { useERP } from '../context/ERPContext'
import { formatINR } from '../lib/format'
import type { DocumentType, ServiceCategory, ServiceItem } from '../types/erp'

const CATEGORIES: ServiceCategory[] = [
  'Certificates',
  'Identity & KYC',
  'Revenue & Land',
  'Licenses & Permits',
  'Welfare Schemes',
  'Tax & Filing',
]

const DOC_OPTIONS: DocumentType[] = [
  'Aadhaar Card',
  'PAN Card',
  'Ration Card',
  'Passport Photo',
  'Signature',
  'School LC / Bonafide',
  'Income Proof',
  'Bank Passbook',
  'Land Record (7/12)',
  'Electricity Bill',
  'Caste / Old Certificate',
  'Birth / Death Proof',
  'Business Registration',
]

const EMPTY_SVC = {
  code: '',
  name: '',
  category: 'Certificates' as ServiceCategory,
  govtFee: '34',
  serviceCharge: '120',
  turnaroundDays: '7',
  portalName: 'Aaple Sarkar',
  requiredDocs: ['Aadhaar Card'] as DocumentType[],
  active: true,
  description: '',
}

export function ServicesPage() {
  const { state, addService, updateService, toggleServiceActive } = useERP()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [catFilter, setCatFilter] = useState<string>('ALL')
  const [activeFilter, setActiveFilter] = useState<string>('ALL')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<ServiceItem | null>(null)
  const [form, setForm] = useState(EMPTY_SVC)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.services.filter((s) => {
      if (catFilter !== 'ALL' && s.category !== catFilter) return false
      if (activeFilter === 'ACTIVE' && !s.active) return false
      if (activeFilter === 'INACTIVE' && s.active) return false
      if (!q) return true
      return (
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.portalName.toLowerCase().includes(q)
      )
    })
  }, [state.services, query, catFilter, activeFilter])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_SVC)
    setErrors({})
    setModalOpen(true)
  }

  const openEdit = (s: ServiceItem) => {
    setEditing(s)
    setForm({
      code: s.code,
      name: s.name,
      category: s.category,
      govtFee: String(s.govtFee),
      serviceCharge: String(s.serviceCharge),
      turnaroundDays: String(s.turnaroundDays),
      portalName: s.portalName,
      requiredDocs: [...s.requiredDocs],
      active: s.active,
      description: s.description ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const toggleDoc = (dt: DocumentType) => {
    setForm((prev) => ({
      ...prev,
      requiredDocs: prev.requiredDocs.includes(dt)
        ? prev.requiredDocs.filter((x) => x !== dt)
        : [...prev.requiredDocs, dt],
    }))
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!form.code.trim()) next.code = 'Service code is required.'
    if (!form.name.trim()) next.name = 'Service name is required.'
    const gf = Number(form.govtFee)
    const sc = Number(form.serviceCharge)
    const td = Number(form.turnaroundDays)
    if (!Number.isFinite(gf) || gf < 0) next.govtFee = 'Must be 0 or more.'
    if (!Number.isFinite(sc) || sc < 0) next.serviceCharge = 'Must be 0 or more.'
    if (!Number.isFinite(td) || td < 1) next.turnaroundDays = 'At least 1 day.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      category: form.category,
      govtFee: gf,
      serviceCharge: sc,
      turnaroundDays: td,
      portalName: form.portalName.trim() || 'Citizen Portal',
      requiredDocs: form.requiredDocs,
      active: form.active,
      description: form.description.trim() || undefined,
    }
    if (editing) updateService(editing.id, payload)
    else addService(payload)
    setModalOpen(false)
  }

  const columns: ColumnDef<ServiceItem>[] = [
    {
      id: 'service',
      header: 'Service',
      rowHeader: true,
      sortable: true,
      sortValue: (s) => s.name,
      cell: (s) => (
        <div>
          <div className="font-semibold text-slate-900">{s.name}</div>
          <div className="text-xs font-normal text-slate-500">
            {s.code} • {s.portalName}
          </div>
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      sortable: true,
      sortValue: (s) => s.category,
      cell: (s) => <Badge tone="blue">{s.category}</Badge>,
    },
    {
      id: 'govt',
      header: 'Govt Fee',
      align: 'end',
      sortable: true,
      sortValue: (s) => s.govtFee,
      cell: (s) => <span className="tabular-nums text-slate-700">{formatINR(s.govtFee)}</span>,
    },
    {
      id: 'charge',
      header: 'Service Charge',
      align: 'end',
      sortable: true,
      sortValue: (s) => s.serviceCharge,
      cell: (s) => <span className="tabular-nums font-medium text-emerald-700">{formatINR(s.serviceCharge)}</span>,
    },
    {
      id: 'total',
      header: 'Total',
      align: 'end',
      sortable: true,
      sortValue: (s) => s.govtFee + s.serviceCharge,
      cell: (s) => <span className="tabular-nums font-bold text-slate-900">{formatINR(s.govtFee + s.serviceCharge)}</span>,
    },
    {
      id: 'eta',
      header: 'ETA',
      align: 'center',
      sortable: true,
      sortValue: (s) => s.turnaroundDays,
      cell: (s) => (
        <span className="inline-flex items-center gap-1 text-xs text-slate-600 tabular-nums">
          <Clock className="h-3.5 w-3.5 text-slate-400" /> {s.turnaroundDays}d
        </span>
      ),
    },
    {
      id: 'docs',
      header: 'Req. Docs',
      align: 'center',
      cell: (s) => (
        <span className="text-xs text-slate-600 tabular-nums" title={s.requiredDocs.join(', ')}>
          {s.requiredDocs.length} docs
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (s) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            toggleServiceActive(s.id)
          }}
          title="Click to toggle Active / Inactive"
        >
          <StatusBadge status={s.active ? 'Active' : 'Inactive'} />
        </button>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'end',
      cell: (s) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => openEdit(s)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label={`Edit ${s.name}`}
          >
            <Edit3 className="h-4 w-4" />
          </button>
          {s.active && (
            <button
              type="button"
              onClick={() => navigate('/applications/new', { state: { serviceId: s.id } })}
              className="rounded-md p-1.5 text-blue-600 hover:bg-blue-50"
              aria-label={`Create application for ${s.name}`}
            >
              <FilePlus2 className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
  ]

  const activeCount = state.services.filter((s) => s.active).length

  return (
    <div className="space-y-5">
      <PageHeader
        title="Services Catalog"
        subtitle={`${state.services.length} configurable services (${activeCount} active) • Government fee tracked separately from Setu service charge`}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Service
          </button>
        }
      />

      <search className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="erp-input pl-9"
            placeholder="Search service name, code, or portal..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter by category"
          className="erp-select sm:w-48"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
        >
          <option value="ALL">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          className="erp-select sm:w-36"
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value)}
        >
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>
      </search>

      <DataTable
        data={filtered}
        columns={columns}
        ariaLabel="Services catalog table"
        onRowClick={openEdit}
        emptyState={
          <EmptyState
            icon={<Briefcase className="h-6 w-6" />}
            title="No services found"
            description="Adjust your filters or add a new configurable Setu service."
          />
        }
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Service — ${editing.code}` : 'Add Configurable Service'}
        subtitle="Set default statutory government fee separately from your center service charge."
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="service-form"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {editing ? 'Save Service' : 'Create Service'}
            </button>
          </>
        }
      >
        <form id="service-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Service Code" htmlFor="svc-code" required error={errors.code}>
              <input
                id="svc-code"
                type="text"
                autoCorrect="off"
                className="erp-input uppercase"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="CERT-NEW"
              />
            </FormField>
            <FormField label="Service Name" htmlFor="svc-name" required error={errors.name} className="sm:col-span-2">
              <input
                id="svc-name"
                type="text"
                className="erp-input"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Marriage Certificate Registration"
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" htmlFor="svc-cat">
              <select
                id="svc-cat"
                className="erp-select"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as ServiceCategory }))}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Government Portal" htmlFor="svc-portal">
              <input
                id="svc-portal"
                type="text"
                className="erp-input"
                value={form.portalName}
                onChange={(e) => setForm((p) => ({ ...p, portalName: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Govt Fee (₹)" htmlFor="svc-govt" required error={errors.govtFee}>
              <input
                id="svc-govt"
                type="text"
                inputMode="decimal"
                className="erp-input tabular-nums"
                value={form.govtFee}
                onChange={(e) => setForm((p) => ({ ...p, govtFee: e.target.value.replace(/[^0-9.]/g, '') }))}
              />
            </FormField>
            <FormField label="Service Charge (₹)" htmlFor="svc-charge" required error={errors.serviceCharge}>
              <input
                id="svc-charge"
                type="text"
                inputMode="decimal"
                className="erp-input tabular-nums"
                value={form.serviceCharge}
                onChange={(e) => setForm((p) => ({ ...p, serviceCharge: e.target.value.replace(/[^0-9.]/g, '') }))}
              />
            </FormField>
            <FormField label="Turnaround (Days)" htmlFor="svc-eta" required error={errors.turnaroundDays}>
              <input
                id="svc-eta"
                type="text"
                inputMode="numeric"
                className="erp-input tabular-nums"
                value={form.turnaroundDays}
                onChange={(e) => setForm((p) => ({ ...p, turnaroundDays: e.target.value.replace(/\D/g, '') }))}
              />
            </FormField>
          </div>

          <div className="rounded-lg border border-blue-100 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-900 tabular-nums">
            Default Customer Total:{' '}
            <strong>{formatINR((Number(form.govtFee) || 0) + (Number(form.serviceCharge) || 0))}</strong>
          </div>

          <fieldset className="rounded-xl border border-slate-200 p-3.5">
            <legend className="px-1 text-xs font-semibold text-slate-700">Required Documents Checklist</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {DOC_OPTIONS.map((dt) => (
                <label key={dt} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.requiredDocs.includes(dt)}
                    onChange={() => toggleDoc(dt)}
                    className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                  />
                  <span>{dt}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <FormField label="Description (Optional)" htmlFor="svc-desc">
            <input
              id="svc-desc"
              type="text"
              className="erp-input"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 accent-blue-600"
            />
            <span>Active and available in New Application intake</span>
          </label>
        </form>
      </Modal>
    </div>
  )
}
