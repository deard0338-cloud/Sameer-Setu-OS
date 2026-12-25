import {
  CheckCircle2,
  Plus,
  Receipt,
  Trash2,
  UserPlus,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ReceiptPreviewModal } from '../components/shared/ReceiptPreviewModal'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { useERP } from '../context/ERPContext'
import { addDaysISO, formatINR, todayISO } from '../lib/format'
import { isValidIndianMobile, isValidUtrReference, normalizeMobile, normalizeUtr } from '../lib/validation'
import type { CustomerCategory, DocumentType, PaymentMode, PaymentRecord } from '../types/erp'

interface PaymentLine {
  id: string
  amount: string
  mode: PaymentMode
  utrReference: string
  upiSenderName: string
}

export function NewApplicationPage() {
  const { state, addCustomer, createApplication } = useERP()
  const location = useLocation()
  const navigate = useNavigate()
  const today = todayISO()

  const activeServices = state.services.filter((s) => s.active)

  const [customerId, setCustomerId] = useState(state.customers[0]?.id ?? '')
  const [serviceId, setServiceId] = useState(activeServices[0]?.id ?? '')
  const [assignedTo, setAssignedTo] = useState(state.activeEmployeeId)
  const [govtFee, setGovtFee] = useState(String(activeServices[0]?.govtFee ?? 0))
  const [serviceCharge, setServiceCharge] = useState(String(activeServices[0]?.serviceCharge ?? 0))
  const [discount, setDiscount] = useState('0')
  const [feeOverrideReason, setFeeOverrideReason] = useState('')
  const [govtAckNumber, setGovtAckNumber] = useState('')
  const [followUpDate, setFollowUpDate] = useState(addDaysISO(today, state.settings.rules.defaultFollowUpDays))
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(
    addDaysISO(today, activeServices[0]?.turnaroundDays ?? 7),
  )
  const [priority, setPriority] = useState<'Normal' | 'Urgent'>('Normal')
  const [docsChecklist, setDocsChecklist] = useState<{ docType: DocumentType; received: boolean }[]>(
    (activeServices[0]?.requiredDocs ?? []).map((dt) => ({ docType: dt, received: false })),
  )
  const [initialNote, setInitialNote] = useState('')
  const [collectNow, setCollectNow] = useState(true)
  const [paymentLines, setPaymentLines] = useState<PaymentLine[]>([
    { id: 'pl-1', amount: String((activeServices[0]?.govtFee ?? 0) + (activeServices[0]?.serviceCharge ?? 0)), mode: 'Cash', utrReference: '', upiSenderName: '' },
  ])
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Quick Add Customer modal
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [qcName, setQcName] = useState('')
  const [qcMobile, setQcMobile] = useState('')
  const [qcCity, setQcCity] = useState('')
  const [qcCategory, setQcCategory] = useState<CustomerCategory>('Individual')
  const [qcError, setQcError] = useState('')

  // Receipt preview after creation
  const [createdReceipt, setCreatedReceipt] = useState<PaymentRecord | null>(null)
  const [createdAppNum, setCreatedAppNum] = useState<string | null>(null)

  const selectedService = state.services.find((s) => s.id === serviceId)

  const applyServiceDefaults = (svcId: string) => {
    setServiceId(svcId)
    const svc = state.services.find((s) => s.id === svcId)
    if (!svc) return
    setGovtFee(String(svc.govtFee))
    setServiceCharge(String(svc.serviceCharge))
    setDiscount('0')
    setExpectedDeliveryDate(addDaysISO(today, svc.turnaroundDays))
    setDocsChecklist(svc.requiredDocs.map((dt) => ({ docType: dt, received: false })))
    setPaymentLines((prev) =>
      prev.length === 1
        ? [{ ...prev[0], amount: String(svc.govtFee + svc.serviceCharge) }]
        : prev,
    )
  }

  useEffect(() => {
    const st = location.state as { customerId?: string; serviceId?: string } | null
    if (st?.customerId) setCustomerId(st.customerId)
    if (st?.serviceId) applyServiceDefaults(st.serviceId)
  }, [location.state])

  const gf = Number(govtFee) || 0
  const sc = Number(serviceCharge) || 0
  const disc = Number(discount) || 0
  const netTotal = Math.max(0, gf + sc - disc)
  const totalCollectedNow = collectNow
    ? paymentLines.reduce((s, l) => s + (Number(l.amount) || 0), 0)
    : 0
  const balanceDue = Math.max(0, netTotal - totalCollectedNow)
  const feeOverridden =
    selectedService !== undefined && (gf !== selectedService.govtFee || sc !== selectedService.serviceCharge || disc > 0)

  const handleQuickAddCustomer = (e: FormEvent) => {
    e.preventDefault()
    if (qcName.trim().length < 2) return setQcError('Enter customer full name.')
    if (!isValidIndianMobile(qcMobile)) return setQcError('Enter valid 10-digit Indian mobile.')
    const cleanMob = normalizeMobile(qcMobile)
    const existing = state.customers.find((c) => normalizeMobile(c.mobile) === cleanMob)
    if (existing) {
      return setQcError(`Mobile already registered to ${existing.fullName} (${existing.customerCode}).`)
    }
    const created = addCustomer({
      fullName: qcName.trim(),
      mobile: cleanMob,
      category: qcCategory,
      address: qcCity.trim() || 'Local address pending',
      villageOrCity: qcCity.trim() || 'Pune',
      taluka: state.settings.district || 'Haveli',
      pincode: state.settings.pincode || '412207',
      kycStatus: 'Pending',
    })
    setCustomerId(created.id)
    setQuickAddOpen(false)
    setQcName('')
    setQcMobile('')
    setQcCity('')
    setQcError('')
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!customerId) next.customerId = 'Select a customer.'
    if (!serviceId) next.serviceId = 'Select a service.'
    if (netTotal < 0) next.discount = 'Discount cannot exceed fee total.'
    if (feeOverridden && disc > 0 && !feeOverrideReason.trim()) {
      next.feeOverrideReason = 'Provide a short note for fee override/discount.'
    }
    if (collectNow) {
      if (totalCollectedNow > netTotal + 0.009) {
        next.payment = `Overpayment blocked: collected (${formatINR(totalCollectedNow)}) exceeds net total (${formatINR(netTotal)}).`
      }
      if (state.settings.rules.requireUtrForUpi) {
        for (const line of paymentLines) {
          if (line.mode !== 'Cash' && (Number(line.amount) || 0) > 0 && !isValidUtrReference(line.utrReference)) {
            next.payment = `Enter a valid alphanumeric UTR reference (6–22 chars) for ${line.mode} payment.`
          }
        }
      }
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return

    const res = createApplication({
      customerId,
      serviceId,
      assignedTo,
      govtFee: gf,
      serviceCharge: sc,
      discount: disc,
      feeOverrideReason: feeOverrideReason.trim() || undefined,
      govtAckNumber: govtAckNumber.trim() || undefined,
      followUpDate,
      expectedDeliveryDate,
      priority,
      docsChecklist,
      initialNote,
      initialPayments: collectNow
        ? paymentLines
            .filter((l) => (Number(l.amount) || 0) > 0)
            .map((l) => ({
              amount: Number(l.amount) || 0,
              mode: l.mode,
              utrReference: l.mode === 'Cash' ? undefined : normalizeUtr(l.utrReference),
              upiSenderName: l.mode === 'Cash' ? undefined : l.upiSenderName.trim() || undefined,
            }))
        : [],
    })
    setCreatedAppNum(res.application.appNumber)
    if (res.createdPayments.length > 0) {
      setCreatedReceipt(res.createdPayments[0])
    } else {
      navigate('/applications', { state: { openAppId: res.application.id } })
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="New Application"
        subtitle="Fast counter intake • Automatically posts application, receipt, Cash Book / UPI entry & audit log"
      />

      <form onSubmit={handleSubmit} className="grid gap-5 xl:grid-cols-[1fr_360px]" noValidate>
        <div className="space-y-5">
          {/* 1. Customer & Service Selection */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-4 text-sm font-bold text-slate-900">1. Citizen & Service Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <div className="flex items-end gap-2">
                  <FormField label="Select Customer" htmlFor="na-cust" required error={errors.customerId} className="flex-1">
                    <select
                      id="na-cust"
                      className="erp-select"
                      value={customerId}
                      onChange={(e) => setCustomerId(e.target.value)}
                    >
                      {state.customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName} — {c.mobile} ({c.customerCode})
                        </option>
                      ))}
                    </select>
                  </FormField>
                  <button
                    type="button"
                    onClick={() => setQuickAddOpen(true)}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    <UserPlus className="h-4 w-4" /> Quick Add
                  </button>
                </div>
              </div>

              <FormField label="Service" htmlFor="na-svc" required error={errors.serviceId} className="sm:col-span-2">
                <select
                  id="na-svc"
                  className="erp-select"
                  value={serviceId}
                  onChange={(e) => applyServiceDefaults(e.target.value)}
                >
                  {activeServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.category}) — Govt {formatINR(s.govtFee)} + Service {formatINR(s.serviceCharge)}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Assign To Employee" htmlFor="na-emp">
                <select
                  id="na-emp"
                  className="erp-select"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                >
                  {state.employees
                    .filter((e) => e.active)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} ({emp.role})
                      </option>
                    ))}
                </select>
              </FormField>

              <FormField label="Priority" htmlFor="na-prio">
                <select
                  id="na-prio"
                  className="erp-select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'Normal' | 'Urgent')}
                >
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </FormField>

              <FormField label="Follow-up Date" htmlFor="na-fu">
                <input
                  id="na-fu"
                  type="date"
                  className="erp-input"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                />
              </FormField>

              <FormField label="Expected Delivery Date" htmlFor="na-eta">
                <input
                  id="na-eta"
                  type="date"
                  className="erp-input"
                  value={expectedDeliveryDate}
                  onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                />
              </FormField>

              <FormField label="Govt Portal Ack / Token No." htmlFor="na-ack" className="sm:col-span-2" hint={`Portal: ${selectedService?.portalName ?? 'Citizen Portal'}`}>
                <input
                  id="na-ack"
                  type="text"
                  autoCorrect="off"
                  className="erp-input tabular-nums"
                  value={govtAckNumber}
                  onChange={(e) => setGovtAckNumber(e.target.value)}
                  placeholder="Optional if submitting later"
                />
              </FormField>
            </div>
          </section>

          {/* 2. Documents Checklist */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">2. Required Documents Checklist</h2>
              <button
                type="button"
                onClick={() =>
                  setDocsChecklist((prev) => prev.map((d) => ({ ...d, received: true })))
                }
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                Mark all received
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {docsChecklist.map((item) => (
                <label
                  key={item.docType}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition ${
                    item.received
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                      : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.received}
                    onChange={() =>
                      setDocsChecklist((prev) =>
                        prev.map((d) =>
                          d.docType === item.docType ? { ...d, received: !d.received } : d,
                        ),
                      )
                    }
                    className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
                  />
                  <span className="font-medium">{item.docType}</span>
                </label>
              ))}
            </div>
            <p className="mt-2.5 text-xs text-slate-500">
              Status will be set automatically to{' '}
              <strong className="text-slate-800">
                {docsChecklist.every((d) => d.received) ? 'Submitted' : 'Docs Pending'}
              </strong>{' '}
              based on checklist completion.
            </p>
          </section>

          {/* 3. Payment Breakdown & Split Payment Support */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">3. Fee Breakdown & Initial Payment</h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={collectNow}
                  onChange={(e) => setCollectNow(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                />
                Collect advance / full payment now
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Government Fee (₹)" htmlFor="na-govt">
                <input
                  id="na-govt"
                  type="text"
                  inputMode="decimal"
                  className="erp-input tabular-nums"
                  value={govtFee}
                  onChange={(e) => setGovtFee(e.target.value.replace(/[^0-9.]/g, ''))}
                />
              </FormField>
              <FormField label="Service Charge (₹)" htmlFor="na-sc">
                <input
                  id="na-sc"
                  type="text"
                  inputMode="decimal"
                  className="erp-input tabular-nums"
                  value={serviceCharge}
                  onChange={(e) => setServiceCharge(e.target.value.replace(/[^0-9.]/g, ''))}
                />
              </FormField>
              <FormField label="Discount (₹)" htmlFor="na-disc" error={errors.discount}>
                <input
                  id="na-disc"
                  type="text"
                  inputMode="decimal"
                  className="erp-input tabular-nums"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value.replace(/[^0-9.]/g, ''))}
                />
              </FormField>
            </div>

            {feeOverridden && (
              <div className="mt-3">
                <FormField label="Fee Override / Discount Reason" htmlFor="na-override" required={disc > 0} error={errors.feeOverrideReason}>
                  <input
                    id="na-override"
                    type="text"
                    className="erp-input"
                    value={feeOverrideReason}
                    onChange={(e) => setFeeOverrideReason(e.target.value)}
                    placeholder="e.g. Senior citizen concession / repeat customer"
                  />
                </FormField>
              </div>
            )}

            {collectNow && (
              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">
                    Payment Lines (Supports split Cash + UPI)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentLines((prev) => [
                        ...prev,
                        { id: `pl-${Date.now()}`, amount: String(balanceDue), mode: 'Google Pay', utrReference: '', upiSenderName: '' },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Split Payment
                  </button>
                </div>

                {paymentLines.map((line, idx) => (
                  <div key={line.id} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <label htmlFor={`pl-amt-${line.id}`} className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Amount (₹)
                      </label>
                      <input
                        id={`pl-amt-${line.id}`}
                        type="text"
                        inputMode="decimal"
                        className="erp-input tabular-nums"
                        value={line.amount}
                        onChange={(e) =>
                          setPaymentLines((prev) =>
                            prev.map((x) =>
                              x.id === line.id ? { ...x, amount: e.target.value.replace(/[^0-9.]/g, '') } : x,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor={`pl-mode-${line.id}`} className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Mode #{idx + 1}
                      </label>
                      <select
                        id={`pl-mode-${line.id}`}
                        className="erp-select"
                        value={line.mode}
                        onChange={(e) =>
                          setPaymentLines((prev) =>
                            prev.map((x) =>
                              x.id === line.id ? { ...x, mode: e.target.value as PaymentMode } : x,
                            ),
                          )
                        }
                      >
                        <option value="Cash">Cash</option>
                        <option value="Google Pay">Google Pay</option>
                        <option value="PhonePe">PhonePe</option>
                        <option value="Other UPI">Other UPI</option>
                      </select>
                    </div>
                    <div className="sm:col-span-5">
                      <label htmlFor={`pl-utr-${line.id}`} className="mb-1 block text-[11px] font-semibold text-slate-600">
                        {line.mode === 'Cash' ? 'Note (Cash Drawer Auto-Post)' : 'UTR Reference No.'}
                      </label>
                      <input
                        id={`pl-utr-${line.id}`}
                        type="text"
                        disabled={line.mode === 'Cash'}
                        className="erp-input tabular-nums disabled:bg-slate-100 disabled:text-slate-400"
                        placeholder={line.mode === 'Cash' ? 'Posts to Cash Book' : '12-digit UPI UTR'}
                        value={line.utrReference}
                        onChange={(e) =>
                          setPaymentLines((prev) =>
                            prev.map((x) => (x.id === line.id ? { ...x, utrReference: e.target.value } : x)),
                          )
                        }
                      />
                    </div>
                    <div className="flex items-end sm:col-span-1">
                      {paymentLines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setPaymentLines((prev) => prev.filter((x) => x.id !== line.id))}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50"
                          aria-label="Remove payment line"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {errors.payment && (
                  <p role="alert" className="text-xs font-semibold text-rose-600">
                    {errors.payment}
                  </p>
                )}
              </div>
            )}

            <div className="mt-4">
              <FormField label="Counter Remarks / Internal Note" htmlFor="na-note">
                <input
                  id="na-note"
                  type="text"
                  className="erp-input"
                  value={initialNote}
                  onChange={(e) => setInitialNote(e.target.value)}
                  placeholder="Optional note for operator follow-up..."
                />
              </FormField>
            </div>
          </section>
        </div>

        {/* Sticky Intake Summary Sidebar */}
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">Intake Summary</h2>
            <p className="mt-0.5 text-xs text-slate-500">{selectedService?.name ?? 'Select a service'}</p>

            <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm tabular-nums">
              <div className="flex justify-between">
                <dt className="text-slate-500">Govt Statutory Fee</dt>
                <dd className="font-medium text-slate-900">{formatINR(gf)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Service Charge</dt>
                <dd className="font-medium text-slate-900">{formatINR(sc)}</dd>
              </div>
              {disc > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Discount</dt>
                  <dd className="font-medium">-{formatINR(disc)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
                <dt>Net Payable</dt>
                <dd>{formatINR(netTotal)}</dd>
              </div>
              <div className="flex justify-between text-emerald-700">
                <dt>Collecting Now</dt>
                <dd className="font-bold">{formatINR(totalCollectedNow)}</dd>
              </div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm font-bold">
                <dt className="text-slate-700">Pending Balance</dt>
                <dd className={balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                  {formatINR(balanceDue)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 space-y-1.5 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Separate Govt vs Service split auto-saved
              </div>
              <div className="flex items-center gap-1.5">
                <Receipt className="h-3.5 w-3.5 text-blue-500" /> Printable receipt generated immediately
              </div>
            </div>

            <button
              type="submit"
              className="mt-5 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              Submit Application & Generate Receipt
            </button>
          </div>
        </aside>
      </form>

      {/* Quick Add Customer Modal */}
      <Modal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        title="Quick Add Customer"
        subtitle="Create a minimal citizen record without leaving intake."
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setQuickAddOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="quick-cust-form"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Add & Select
            </button>
          </>
        }
      >
        <form id="quick-cust-form" onSubmit={handleQuickAddCustomer} className="space-y-3">
          <FormField label="Full Name" htmlFor="qc-name" required>
            <input id="qc-name" type="text" className="erp-input" value={qcName} onChange={(e) => setQcName(e.target.value)} />
          </FormField>
          <FormField label="Mobile Number" htmlFor="qc-mobile" required>
            <input
              id="qc-mobile"
              type="tel"
              inputMode="numeric"
              className="erp-input tabular-nums"
              value={qcMobile}
              onChange={(e) => setQcMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Village / City" htmlFor="qc-city">
              <input id="qc-city" type="text" className="erp-input" value={qcCity} onChange={(e) => setQcCity(e.target.value)} />
            </FormField>
            <FormField label="Category" htmlFor="qc-cat">
              <select id="qc-cat" className="erp-select" value={qcCategory} onChange={(e) => setQcCategory(e.target.value as CustomerCategory)}>
                <option value="Individual">Individual</option>
                <option value="Student">Student</option>
                <option value="Farmer">Farmer</option>
                <option value="Business">Business</option>
                <option value="Senior Citizen">Senior Citizen</option>
              </select>
            </FormField>
          </div>
          {qcError && <p role="alert" className="text-xs font-semibold text-rose-600">{qcError}</p>}
        </form>
      </Modal>

      {/* Instant Receipt Preview after Intake */}
      <ReceiptPreviewModal
        payment={createdReceipt}
        onClose={() => {
          setCreatedReceipt(null)
          if (createdAppNum) navigate('/applications')
        }}
      />
    </div>
  )
}
