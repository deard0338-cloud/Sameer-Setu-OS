import { AlertTriangle, Edit3, FilePlus2, FolderLock, Phone, Plus, Search, Users } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Badge, StatusBadge } from '../components/ui/Badge'
import { DataTable, type ColumnDef } from '../components/ui/DataTable'
import { Drawer } from '../components/ui/Drawer'
import { EmptyState } from '../components/ui/EmptyState'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { useERP } from '../context/ERPContext'
import { formatDate, formatINR } from '../lib/format'
import { isValidEmail, isValidIndianMobile, isValidPincode, normalizeMobile } from '../lib/validation'
import { calcApplicationFinancials } from '../services/erpCalculations'
import type { Customer, CustomerCategory, KycStatus } from '../types/erp'

const EMPTY_FORM = {
  fullName: '',
  mobile: '',
  altMobile: '',
  email: '',
  category: 'Individual' as CustomerCategory,
  address: '',
  villageOrCity: '',
  taluka: 'Haveli',
  pincode: '',
  aadhaarLast4: '',
  panMasked: '',
  kycStatus: 'Pending' as KycStatus,
  notes: '',
}

export function CustomersPage() {
  const { state, addCustomer, updateCustomer } = useERP()
  const navigate = useNavigate()
  const location = useLocation()
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [kycFilter, setKycFilter] = useState<string>('ALL')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setErrors({})
    setModalOpen(true)
  }

  useEffect(() => {
    const locState = location.state as { openCustomerId?: string; openNew?: boolean } | null
    if (locState?.openCustomerId) {
      setSelectedId(locState.openCustomerId)
    } else if (locState?.openNew) {
      setEditing(null)
      setForm(EMPTY_FORM)
      setErrors({})
      setModalOpen(true)
    }
  }, [location.state])

  const openEdit = (c: Customer) => {
    setEditing(c)
    setForm({
      fullName: c.fullName,
      mobile: c.mobile,
      altMobile: c.altMobile ?? '',
      email: c.email ?? '',
      category: c.category,
      address: c.address,
      villageOrCity: c.villageOrCity,
      taluka: c.taluka,
      pincode: c.pincode,
      aadhaarLast4: c.aadhaarLast4 ?? '',
      panMasked: c.panMasked ?? '',
      kycStatus: c.kycStatus,
      notes: c.notes ?? '',
    })
    setErrors({})
    setModalOpen(true)
  }

  const statsByCustomer = useMemo(() => {
    const map = new Map<string, { apps: number; docs: number; billed: number; paid: number; due: number }>()
    for (const c of state.customers) {
      const apps = state.applications.filter((a) => a.customerId === c.id)
      const docs = state.documents.filter((d) => d.customerId === c.id).length
      let billed = 0
      let paid = 0
      let due = 0
      for (const a of apps) {
        const fin = calcApplicationFinancials(a, state.payments)
        billed += fin.totalFee
        paid += fin.totalPaid
        due += fin.pendingDue
      }
      map.set(c.id, { apps: apps.length, docs, billed, paid, due })
    }
    return map
  }, [state.customers, state.applications, state.documents, state.payments])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.customers.filter((c) => {
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false
      if (kycFilter !== 'ALL' && c.kycStatus !== kycFilter) return false
      if (!q) return true
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.mobile.includes(q) ||
        c.customerCode.toLowerCase().includes(q) ||
        c.villageOrCity.toLowerCase().includes(q)
      )
    })
  }, [state.customers, query, categoryFilter, kycFilter])

  const selected = state.customers.find((c) => c.id === selectedId) ?? null
  const selectedApps = selected ? state.applications.filter((a) => a.customerId === selected.id) : []
  const selectedDocs = selected ? state.documents.filter((d) => d.customerId === selected.id) : []

  const duplicateWarning = useMemo(() => {
    const cleanMob = normalizeMobile(form.mobile)
    const cleanName = form.fullName.trim().toLowerCase()
    const others = state.customers.filter((c) => (editing ? c.id !== editing.id : true))
    const dupMobile =
      cleanMob.length === 10
        ? others.find((c) => normalizeMobile(c.mobile) === cleanMob || (c.altMobile && normalizeMobile(c.altMobile) === cleanMob))
        : undefined
    const dupName =
      cleanName.length >= 3
        ? others.find((c) => c.fullName.trim().toLowerCase() === cleanName)
        : undefined
    return { dupMobile, dupName }
  }, [state.customers, form.mobile, form.fullName, editing])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (form.fullName.trim().length < 2) next.fullName = 'Full name is required (min 2 chars).'
    if (!isValidIndianMobile(form.mobile)) next.mobile = 'Enter a valid 10-digit Indian mobile number.'
    else if (duplicateWarning.dupMobile) {
      next.mobile = `Duplicate mobile! Already registered to ${duplicateWarning.dupMobile.fullName} (${duplicateWarning.dupMobile.customerCode}).`
    }
    if (form.altMobile && !isValidIndianMobile(form.altMobile)) next.altMobile = 'Enter a valid 10-digit alternate mobile.'
    if (!isValidEmail(form.email)) next.email = 'Enter a valid email address.'
    if (!form.address.trim()) next.address = 'Address is required.'
    if (!form.villageOrCity.trim()) next.villageOrCity = 'Village or city is required.'
    if (!isValidPincode(form.pincode)) next.pincode = 'PIN code must be 6 digits.'
    if (form.aadhaarLast4 && !/^\d{4}$/.test(form.aadhaarLast4)) next.aadhaarLast4 = 'Enter only last 4 digits (e.g. 4821).'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    const payload = {
      ...form,
      fullName: form.fullName.trim(),
      mobile: form.mobile.replace(/\D/g, ''),
      altMobile: form.altMobile.trim() || undefined,
      email: form.email.trim() || undefined,
      aadhaarLast4: form.aadhaarLast4.trim() || undefined,
      panMasked: form.panMasked.trim().toUpperCase() || undefined,
      notes: form.notes.trim() || undefined,
    }
    if (editing) {
      updateCustomer(editing.id, payload)
    } else {
      const created = addCustomer(payload)
      setSelectedId(created.id)
    }
    setModalOpen(false)
  }

  const columns: ColumnDef<Customer>[] = [
    {
      id: 'name',
      header: 'Customer',
      rowHeader: true,
      sortable: true,
      sortValue: (c) => c.fullName,
      cell: (c) => (
        <div>
          <div className="font-semibold text-slate-900">{c.fullName}</div>
          <div className="text-xs font-normal text-slate-500 tabular-nums">{c.customerCode}</div>
        </div>
      ),
    },
    {
      id: 'mobile',
      header: 'Contact',
      cell: (c) => (
        <div className="text-xs">
          <div className="inline-flex items-center gap-1 font-medium text-slate-800 tabular-nums">
            <Phone className="h-3 w-3 text-slate-400" /> {c.mobile}
          </div>
          <div className="text-slate-500">{c.villageOrCity}, {c.taluka}</div>
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      sortable: true,
      sortValue: (c) => c.category,
      cell: (c) => <Badge tone="slate">{c.category}</Badge>,
    },
    {
      id: 'kyc',
      header: 'KYC',
      sortable: true,
      sortValue: (c) => c.kycStatus,
      cell: (c) => <StatusBadge status={c.kycStatus} />,
    },
    {
      id: 'apps',
      header: 'Apps / Docs',
      align: 'center',
      sortable: true,
      sortValue: (c) => statsByCustomer.get(c.id)?.apps ?? 0,
      cell: (c) => {
        const st = statsByCustomer.get(c.id)
        return (
          <span className="text-xs font-medium text-slate-700 tabular-nums">
            {st?.apps ?? 0} apps • {st?.docs ?? 0} docs
          </span>
        )
      },
    },
    {
      id: 'due',
      header: 'Pending Due',
      align: 'end',
      sortable: true,
      sortValue: (c) => statsByCustomer.get(c.id)?.due ?? 0,
      cell: (c) => {
        const due = statsByCustomer.get(c.id)?.due ?? 0
        return (
          <span className={`font-semibold tabular-nums ${due > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
            {due > 0 ? formatINR(due) : 'Cleared'}
          </span>
        )
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'end',
      cell: (c) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => openEdit(c)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label={`Edit ${c.fullName}`}
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/applications/new', { state: { customerId: c.id } })}
            className="rounded-md p-1.5 text-blue-600 hover:bg-blue-50"
            aria-label={`New application for ${c.fullName}`}
          >
            <FilePlus2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        subtitle={`${state.customers.length} registered citizens • Click any row to view ledger, applications & vault documents`}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Customer
          </button>
        }
      />

      {/* Search & Filters */}
      <search className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, mobile, customer code, or village..."
            className="erp-input pl-9"
          />
        </div>
        <select
          aria-label="Filter by category"
          className="erp-select sm:w-44"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="ALL">All Categories</option>
          <option value="Individual">Individual</option>
          <option value="Student">Student</option>
          <option value="Farmer">Farmer</option>
          <option value="Business">Business</option>
          <option value="Senior Citizen">Senior Citizen</option>
        </select>
        <select
          aria-label="Filter by KYC status"
          className="erp-select sm:w-40"
          value={kycFilter}
          onChange={(e) => setKycFilter(e.target.value)}
        >
          <option value="ALL">All KYC Status</option>
          <option value="Verified">Verified</option>
          <option value="Partial">Partial</option>
          <option value="Pending">Pending</option>
        </select>
      </search>

      <DataTable
        data={filtered}
        columns={columns}
        ariaLabel="Customer directory"
        onRowClick={(c) => setSelectedId(c.id)}
        emptyState={
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No customers found"
            description="Adjust your search or filters, or register a new citizen profile."
            action={
              <button
                type="button"
                onClick={openCreate}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Add Customer
              </button>
            }
          />
        }
      />

      {/* Customer Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.fullName ?? ''}
        subtitle={selected ? `${selected.customerCode} • ${selected.category} • Joined ${formatDate(selected.createdAt)}` : undefined}
        headerExtra={selected ? <StatusBadge status={selected.kycStatus} /> : undefined}
        footer={
          selected && (
            <>
              <button
                type="button"
                onClick={() => openEdit(selected)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit Profile
              </button>
              <button
                type="button"
                onClick={() => navigate('/vault', { state: { customerId: selected.id } })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FolderLock className="h-3.5 w-3.5" /> Open Vault ({selectedDocs.length})
              </button>
              <button
                type="button"
                onClick={() => navigate('/applications/new', { state: { customerId: selected.id } })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <FilePlus2 className="h-3.5 w-3.5" /> New Application
              </button>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center tabular-nums">
              <div>
                <div className="text-[11px] font-medium text-slate-500">Total Billed</div>
                <div className="mt-0.5 text-base font-bold text-slate-900">
                  {formatINR(statsByCustomer.get(selected.id)?.billed ?? 0)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">Paid (Net)</div>
                <div className="mt-0.5 text-base font-bold text-emerald-700">
                  {formatINR(statsByCustomer.get(selected.id)?.paid ?? 0)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-500">Pending Due</div>
                <div className="mt-0.5 text-base font-bold text-amber-700">
                  {formatINR(statsByCustomer.get(selected.id)?.due ?? 0)}
                </div>
              </div>
            </div>

            <div className="grid gap-3 rounded-xl border border-slate-200 p-4 text-sm sm:grid-cols-2">
              <div>
                <div className="text-xs text-slate-400">Primary Mobile</div>
                <div className="font-medium text-slate-900 tabular-nums">{selected.mobile}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Email</div>
                <div className="font-medium text-slate-900">{selected.email || '—'}</div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-xs text-slate-400">Address</div>
                <div className="font-medium text-slate-900">
                  {selected.address}, {selected.villageOrCity}, Tal. {selected.taluka} - {selected.pincode}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Aadhaar Reference (Masked)</div>
                <div className="font-medium text-slate-900 tabular-nums">
                  {selected.aadhaarLast4 ? `•••• ${selected.aadhaarLast4}` : 'Not provided'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">PAN Reference (Masked)</div>
                <div className="font-medium text-slate-900 tabular-nums">{selected.panMasked ? 'On file (masked)' : 'Not provided'}</div>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Applications ({selectedApps.length})
              </h3>
              {selectedApps.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  No applications submitted yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {selectedApps.map((app) => {
                    const svc = state.services.find((s) => s.id === app.serviceId)
                    const fin = calcApplicationFinancials(app, state.payments)
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => navigate('/applications', { state: { openAppId: app.id } })}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">{svc?.name}</span>
                            <StatusBadge status={app.status} />
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                            {app.appNumber} • {formatDate(app.submittedDate)}
                          </div>
                        </div>
                        <div className="text-right text-xs tabular-nums">
                          <div className="font-semibold text-slate-900">{formatINR(fin.totalFee)}</div>
                          {fin.pendingDue > 0 && <div className="text-amber-700">Due {formatINR(fin.pendingDue)}</div>}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                Vault Documents ({selectedDocs.length})
              </h3>
              {selectedDocs.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  No documents uploaded in vault.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {selectedDocs.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800">{doc.docType}</div>
                        <div className="truncate text-slate-500">{doc.fileName}</div>
                      </div>
                      <StatusBadge status={doc.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Add / Edit Customer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Customer — ${editing.customerCode}` : 'Add New Customer'}
        subtitle="Store masked KYC metadata only. Full Aadhaar scans belong in Document Vault."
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
              form="customer-form"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {editing ? 'Save Changes' : 'Register Customer'}
            </button>
          </>
        }
      >
        <form id="customer-form" onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
          {(duplicateWarning.dupMobile || duplicateWarning.dupName) && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 sm:col-span-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                {duplicateWarning.dupMobile ? (
                  <>
                    <strong>Duplicate Mobile Blocked:</strong> This number belongs to{' '}
                    <strong>{duplicateWarning.dupMobile.fullName}</strong> ({duplicateWarning.dupMobile.customerCode}).
                  </>
                ) : (
                  <>
                    <strong>Possible Duplicate Name:</strong> "{duplicateWarning.dupName?.fullName}" already exists (
                    {duplicateWarning.dupName?.customerCode}, {duplicateWarning.dupName?.mobile}). Confirm this is a different person.
                  </>
                )}
              </div>
            </div>
          )}
          <FormField label="Full Name" htmlFor="cust-name" required error={errors.fullName}>
            <input
              id="cust-name"
              type="text"
              autoComplete="name"
              className="erp-input"
              value={form.fullName}
              aria-invalid={Boolean(errors.fullName)}
              onChange={(e) => {
                setForm((p) => ({ ...p, fullName: e.target.value }))
                setErrors((p) => ({ ...p, fullName: '' }))
              }}
              placeholder="e.g. Sanjay Deshpande"
            />
          </FormField>

          <FormField label="Category" htmlFor="cust-cat" required>
            <select
              id="cust-cat"
              className="erp-select"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as CustomerCategory }))}
            >
              <option value="Individual">Individual</option>
              <option value="Student">Student</option>
              <option value="Farmer">Farmer</option>
              <option value="Business">Business</option>
              <option value="Senior Citizen">Senior Citizen</option>
            </select>
          </FormField>

          <FormField label="Mobile Number" htmlFor="cust-mobile" required error={errors.mobile}>
            <input
              id="cust-mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              className="erp-input tabular-nums"
              value={form.mobile}
              aria-invalid={Boolean(errors.mobile)}
              onChange={(e) => {
                setForm((p) => ({ ...p, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))
                setErrors((p) => ({ ...p, mobile: '' }))
              }}
              placeholder="10-digit mobile"
            />
          </FormField>

          <FormField label="Alternate Mobile" htmlFor="cust-alt-mobile" error={errors.altMobile}>
            <input
              id="cust-alt-mobile"
              type="tel"
              inputMode="numeric"
              className="erp-input tabular-nums"
              value={form.altMobile}
              onChange={(e) => setForm((p) => ({ ...p, altMobile: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
              placeholder="Optional"
            />
          </FormField>

          <FormField label="Email Address" htmlFor="cust-email" error={errors.email}>
            <input
              id="cust-email"
              type="email"
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              className="erp-input"
              value={form.email}
              onChange={(e) => {
                setForm((p) => ({ ...p, email: e.target.value }))
                setErrors((p) => ({ ...p, email: '' }))
              }}
              placeholder="optional@example.com"
            />
          </FormField>

          <FormField label="KYC Status" htmlFor="cust-kyc">
            <select
              id="cust-kyc"
              className="erp-select"
              value={form.kycStatus}
              onChange={(e) => setForm((p) => ({ ...p, kycStatus: e.target.value as KycStatus }))}
            >
              <option value="Pending">Pending</option>
              <option value="Partial">Partial</option>
              <option value="Verified">Verified</option>
            </select>
          </FormField>

          <FormField label="Street Address" htmlFor="cust-address" required error={errors.address} className="sm:col-span-2">
            <textarea
              id="cust-address"
              rows={2}
              autoComplete="street-address"
              className="erp-textarea"
              value={form.address}
              aria-invalid={Boolean(errors.address)}
              onChange={(e) => {
                setForm((p) => ({ ...p, address: e.target.value }))
                setErrors((p) => ({ ...p, address: '' }))
              }}
              placeholder="House/Flat, Landmark, Road"
            />
          </FormField>

          <FormField label="Village / City" htmlFor="cust-city" required error={errors.villageOrCity}>
            <input
              id="cust-city"
              type="text"
              className="erp-input"
              value={form.villageOrCity}
              onChange={(e) => setForm((p) => ({ ...p, villageOrCity: e.target.value }))}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Taluka" htmlFor="cust-taluka">
              <input
                id="cust-taluka"
                type="text"
                className="erp-input"
                value={form.taluka}
                onChange={(e) => setForm((p) => ({ ...p, taluka: e.target.value }))}
              />
            </FormField>
            <FormField label="PIN Code" htmlFor="cust-pin" error={errors.pincode}>
              <input
                id="cust-pin"
                type="text"
                inputMode="numeric"
                className="erp-input tabular-nums"
                value={form.pincode}
                onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                placeholder="412207"
              />
            </FormField>
          </div>

          <FormField label="Aadhaar Last 4 Digits" htmlFor="cust-aadh" error={errors.aadhaarLast4} hint="Never store full Aadhaar number in plaintext.">
            <input
              id="cust-aadh"
              type="text"
              inputMode="numeric"
              className="erp-input tabular-nums"
              value={form.aadhaarLast4}
              onChange={(e) => setForm((p) => ({ ...p, aadhaarLast4: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
              placeholder="4821"
            />
          </FormField>

          <FormField label="PAN (Masked)" htmlFor="cust-pan" hint="e.g. ABCPJ****K">
            <input
              id="cust-pan"
              type="text"
              className="erp-input uppercase tabular-nums"
              value={form.panMasked}
              onChange={(e) => setForm((p) => ({ ...p, panMasked: e.target.value }))}
              placeholder="ABCPJ****K"
            />
          </FormField>

          <FormField label="Internal Notes" htmlFor="cust-notes" className="sm:col-span-2">
            <input
              id="cust-notes"
              type="text"
              className="erp-input"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Preferred language, family reference, etc."
            />
          </FormField>
        </form>
      </Modal>
    </div>
  )
}
