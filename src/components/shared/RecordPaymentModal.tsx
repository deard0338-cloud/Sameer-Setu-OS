import { useEffect, useState, type FormEvent } from 'react'
import { useERP } from '../../context/ERPContext'
import { formatINR } from '../../lib/format'
import { isValidPositiveAmount, isValidUtrReference, normalizeUtr, roundCurrency } from '../../lib/validation'
import { allocatePaymentSplit, calcApplicationFinancials } from '../../services/erpCalculations'
import type { PaymentMode, PaymentRecord } from '../../types/erp'
import { FormField } from '../ui/FormField'
import { Modal } from '../ui/Modal'

export function RecordPaymentModal({
  open,
  onClose,
  preselectedApplicationId,
  onRecorded,
}: {
  open: boolean
  onClose: () => void
  preselectedApplicationId?: string
  onRecorded?: (payment: PaymentRecord) => void
}) {
  const { state, recordPayment } = useERP()
  const [appId, setAppId] = useState(preselectedApplicationId ?? '')
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState<PaymentMode>('Cash')
  const [utr, setUtr] = useState('')
  const [senderName, setSenderName] = useState('')
  const [remarks, setRemarks] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const openApps = state.applications.filter((a) => {
    const fin = calcApplicationFinancials(a, state.payments)
    return fin.pendingDue > 0
  })

  useEffect(() => {
    if (open) {
      const target = preselectedApplicationId ?? openApps[0]?.id ?? ''
      setAppId(target)
      const appObj = state.applications.find((a) => a.id === target)
      if (appObj) {
        const fin = calcApplicationFinancials(appObj, state.payments)
        setAmount(fin.pendingDue > 0 ? String(fin.pendingDue) : '')
      } else {
        setAmount('')
      }
      setMode('Cash')
      setUtr('')
      setSenderName('')
      setRemarks('')
      setErrors({})
    }
  }, [open, preselectedApplicationId])

  const selectedApp = state.applications.find((a) => a.id === appId)
  const selectedFin = selectedApp ? calcApplicationFinancials(selectedApp, state.payments) : null
  const numAmount = Number(amount) || 0
  const previewSplit = selectedApp ? allocatePaymentSplit(selectedApp, state.payments, numAmount) : null

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!selectedApp) nextErrors.appId = 'Please select an application.'
    const cleanAmt = roundCurrency(numAmount)
    if (!isValidPositiveAmount(amount)) nextErrors.amount = 'Enter a valid amount greater than ₹0 (no negative values).'
    else if (selectedFin && cleanAmt > selectedFin.pendingDue + 0.009) {
      nextErrors.amount = `Overpayment blocked: amount exceeds pending balance (${formatINR(selectedFin.pendingDue)}).`
    }
    if (mode !== 'Cash' && state.settings.rules.requireUtrForUpi && !isValidUtrReference(utr)) {
      nextErrors.utr = 'Enter a valid alphanumeric UTR reference (6–22 characters).'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const payment = recordPayment({
      applicationId: selectedApp!.id,
      amount: cleanAmt,
      mode,
      utrReference: mode === 'Cash' ? undefined : normalizeUtr(utr),
      upiSenderName: mode === 'Cash' ? undefined : senderName.trim() || undefined,
      remarks: remarks.trim() || undefined,
    })
    if (!payment) return
    onRecorded?.(payment)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Payment"
      subtitle="Supports partial or full settlement across Cash, Google Pay, PhonePe, or Other UPI."
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="record-payment-form"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Save Receipt {numAmount > 0 ? `(${formatINR(numAmount)})` : ''}
          </button>
        </>
      }
    >
      <form id="record-payment-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormField label="Application" htmlFor="pay-app" required error={errors.appId}>
          <select
            id="pay-app"
            className="erp-select"
            value={appId}
            aria-invalid={Boolean(errors.appId)}
            onChange={(e) => {
              const id = e.target.value
              setAppId(id)
              const nextApp = state.applications.find((a) => a.id === id)
              if (nextApp) {
                const fin = calcApplicationFinancials(nextApp, state.payments)
                setAmount(fin.pendingDue > 0 ? String(fin.pendingDue) : '')
              }
              setErrors((prev) => ({ ...prev, appId: '' }))
            }}
          >
            <option value="">Select application...</option>
            {(preselectedApplicationId && !openApps.some((a) => a.id === preselectedApplicationId)
              ? [state.applications.find((a) => a.id === preselectedApplicationId)!, ...openApps].filter(Boolean)
              : openApps
            ).map((a) => {
              const cust = state.customers.find((c) => c.id === a.customerId)
              const svc = state.services.find((s) => s.id === a.serviceId)
              const fin = calcApplicationFinancials(a, state.payments)
              return (
                <option key={a.id} value={a.id}>
                  {a.appNumber} — {cust?.fullName} ({svc?.name}) • Due {formatINR(fin.pendingDue)}
                </option>
              )
            })}
          </select>
        </FormField>

        {selectedFin && (
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-xs tabular-nums">
            <div>
              <div className="text-slate-500">Total Fee</div>
              <div className="mt-0.5 font-bold text-slate-900">{formatINR(selectedFin.totalFee)}</div>
            </div>
            <div>
              <div className="text-slate-500">Paid So Far</div>
              <div className="mt-0.5 font-bold text-emerald-700">{formatINR(selectedFin.totalPaid)}</div>
            </div>
            <div>
              <div className="text-slate-500">Pending Due</div>
              <div className="mt-0.5 font-bold text-amber-700">{formatINR(selectedFin.pendingDue)}</div>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Amount Received (₹)"
            htmlFor="pay-amount"
            required
            error={errors.amount}
            hint={selectedFin ? `Partial allowed. Max ${formatINR(selectedFin.pendingDue)}` : undefined}
          >
            <input
              id="pay-amount"
              type="text"
              inputMode="decimal"
              className="erp-input tabular-nums"
              value={amount}
              aria-invalid={Boolean(errors.amount)}
              onChange={(e) => {
                setAmount(e.target.value.replace(/[^0-9.]/g, ''))
                setErrors((prev) => ({ ...prev, amount: '' }))
              }}
              placeholder="e.g. 250"
            />
          </FormField>

          <FormField label="Payment Mode" htmlFor="pay-mode" required>
            <select
              id="pay-mode"
              className="erp-select"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as PaymentMode)
                setErrors((prev) => ({ ...prev, utr: '' }))
              }}
            >
              <option value="Cash">Cash</option>
              <option value="Google Pay">Google Pay</option>
              <option value="PhonePe">PhonePe</option>
              <option value="Other UPI">Other UPI</option>
            </select>
          </FormField>
        </div>

        {previewSplit && numAmount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 text-xs text-blue-900 tabular-nums">
            <span className="font-medium">Auto Fee Split Allocation:</span>
            <span>
              Govt Fee: <strong>{formatINR(previewSplit.govtFeePortion, true)}</strong> • Service Charge:{' '}
              <strong>{formatINR(previewSplit.serviceChargePortion, true)}</strong>
            </span>
          </div>
        )}

        {mode !== 'Cash' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="UTR / Reference No." htmlFor="pay-utr" required={state.settings.rules.requireUtrForUpi} error={errors.utr}>
              <input
                id="pay-utr"
                type="text"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="erp-input tabular-nums"
                value={utr}
                aria-invalid={Boolean(errors.utr)}
                onChange={(e) => {
                  setUtr(e.target.value)
                  setErrors((prev) => ({ ...prev, utr: '' }))
                }}
                placeholder="12-digit UPI UTR"
              />
            </FormField>
            <FormField label="UPI Sender Name" htmlFor="pay-sender">
              <input
                id="pay-sender"
                type="text"
                className="erp-input"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Optional payer name"
              />
            </FormField>
          </div>
        )}

        <FormField label="Remarks" htmlFor="pay-remarks">
          <input
            id="pay-remarks"
            type="text"
            className="erp-input"
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="e.g. Advance towards govt fee, final pickup payment..."
          />
        </FormField>
      </form>
    </Modal>
  )
}
