import { CheckCircle2, Download, Mail, MapPin, Phone, Printer, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useERP } from '../../context/ERPContext'
import { amountToWordsINR, exportToJSON, formatDate, formatDateTime, formatINR } from '../../lib/format'
import { calcApplicationFinancials } from '../../services/erpCalculations'
import type { PaymentRecord } from '../../types/erp'
import { Modal } from './../ui/Modal'

export function ReceiptPreviewModal({
  payment,
  onClose,
}: {
  payment: PaymentRecord | null
  onClose: () => void
}) {
  const { state } = useERP()
  const [format, setFormat] = useState<'a4' | 'thermal'>('a4')

  useEffect(() => {
    if (!payment) return
    document.body.classList.add('printing-receipt-active')
    return () => {
      document.body.classList.remove('printing-receipt-active')
    }
  }, [payment])

  if (!payment) return null

  const app = state.applications.find((a) => a.id === payment.applicationId)
  const customer = state.customers.find((c) => c.id === payment.customerId)
  const service = state.services.find((s) => s.id === app?.serviceId)
  const collector = state.employees.find((e) => e.id === payment.collectedBy)
  const fin = app ? calcApplicationFinancials(app, state.payments) : null
  const paymentsBeforeThis = app
    ? state.payments
        .filter((p) => p.applicationId === app.id && p.paidAt < payment.paidAt)
        .reduce((s, p) => s + p.amount, 0)
    : 0

  const isReversal = payment.entryType === 'Reversal' || Boolean(payment.isReversed)
  const isPaidFull = fin ? fin.pendingDue <= 0.009 : false
  const receiptTitle =
    payment.entryType === 'Reversal'
      ? 'REVERSAL / REFUND VOUCHER'
      : payment.entryType === 'Adjustment'
        ? 'ADJUSTMENT RECEIPT'
        : 'OFFICIAL PAYMENT RECEIPT'

  const handlePrint = () => {
    document.body.classList.toggle('print-format-thermal', format === 'thermal')
    window.print()
  }

  return (
    <Modal
      open={Boolean(payment)}
      onClose={onClose}
      title={`Receipt Preview — ${payment.receiptNumber}`}
      subtitle="Official A4 Printable CSC Format (Save as PDF or Print) • 80mm Thermal supported"
      size={format === 'thermal' ? 'sm' : 'xl'}
      footer={
        <>
          <div className="mr-auto flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setFormat('a4')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                format === 'a4' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              A4 Official Receipt
            </button>
            <button
              type="button"
              onClick={() => setFormat('thermal')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                format === 'thermal' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              80mm Thermal
            </button>
          </div>
          <button
            type="button"
            onClick={() =>
              exportToJSON(`${payment.receiptNumber}.json`, {
                center: state.settings.centerName,
                phone: state.settings.phone,
                address: `${state.settings.address}, ${state.settings.district}, ${state.settings.state} - ${state.settings.pincode}`,
                receipt: payment,
                amountInWords: amountToWordsINR(payment.amount),
                customer: customer?.fullName,
                application: app?.appNumber,
                service: service?.name,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-800"
          >
            <Printer className="h-3.5 w-3.5" />
            {format === 'thermal' ? 'Print Thermal Slip' : 'Print / Save A4 PDF'}
          </button>
        </>
      }
    >
      {format === 'thermal' ? (
        /* ========================= 80mm THERMAL SLIP ========================= */
        <div className="receipt-print-root relative mx-auto max-w-[300px] rounded-xl border border-slate-300 bg-white p-4 font-mono text-xs text-slate-900">
          {isReversal && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="rotate-[-18deg] rounded border-2 border-rose-500/40 px-3 py-1 text-xl font-black tracking-widest text-rose-600/40">
                {payment.entryType === 'Reversal' ? 'REVERSAL' : 'REVERSED'}
              </span>
            </div>
          )}
          <div className="border-b border-dashed border-slate-400 pb-3 text-center">
            <div className="text-sm font-black uppercase leading-tight">{state.settings.centerName}</div>
            <div className="mt-1 text-[10px] leading-snug text-slate-600">
              {state.settings.address}
              <br />
              {state.settings.district}, {state.settings.state} - {state.settings.pincode}
            </div>
            <div className="mt-1 text-[11px] font-bold">Mob: +91 {state.settings.phone}</div>
          </div>

          <div className="border-b border-dashed border-slate-400 py-2 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider">{receiptTitle}</div>
            <div className="mt-0.5 text-sm font-black tabular-nums">{payment.receiptNumber}</div>
            <div className="text-[10px] text-slate-600 tabular-nums">{formatDateTime(payment.paidAt)}</div>
          </div>

          <div className="space-y-1 border-b border-dashed border-slate-400 py-2.5 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Customer:</span>
              <span className="text-right font-bold">{customer?.fullName ?? '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Mobile:</span>
              <span className="tabular-nums">{customer?.mobile ?? '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Service:</span>
              <span className="text-right font-bold">{service?.name ?? '—'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">App No:</span>
              <span className="tabular-nums">{app?.appNumber ?? '—'}</span>
            </div>
            {app?.govtAckNumber && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Ack No:</span>
                <span className="tabular-nums">{app.govtAckNumber}</span>
              </div>
            )}
          </div>

          <div className="space-y-1 border-b border-dashed border-slate-400 py-2.5 text-[11px] tabular-nums">
            <div className="flex justify-between">
              <span>Govt Fee</span>
              <span>{formatINR(payment.govtFeePortion, true)}</span>
            </div>
            <div className="flex justify-between">
              <span>Service Charge</span>
              <span>{formatINR(payment.serviceChargePortion, true)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-1 text-xs font-black">
              <span>{payment.amount < 0 ? 'REFUND' : 'PAID NOW'}</span>
              <span>{formatINR(payment.amount, true)}</span>
            </div>
            <div className="flex justify-between pt-0.5 text-[10px]">
              <span>Mode: {payment.mode}</span>
              <span>{payment.utrReference ? `UTR:${payment.utrReference}` : ''}</span>
            </div>
            {fin && (
              <div className="flex justify-between border-t border-dashed border-slate-300 pt-1 font-bold">
                <span>Balance Due</span>
                <span>{formatINR(fin.pendingDue, true)}</span>
              </div>
            )}
          </div>

          <div className="pt-2.5 text-center text-[10px] leading-snug text-slate-600">
            <div>{amountToWordsINR(payment.amount)}</div>
            <div className="mt-2 font-bold">Thank You! Visit Again.</div>
            <div className="mt-0.5 text-[9px] text-slate-500">Recd by: {collector?.fullName ?? 'Staff'}</div>
          </div>
        </div>
      ) : (
        /* ========================= PROFESSIONAL A4 RECEIPT ========================= */
        <article className="receipt-print-root relative mx-auto w-full max-w-[794px] overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-900 shadow-sm">
          {/* Subtle Indian Tricolor-Inspired Official Top Ribbon */}
          <div className="print-color-exact flex h-1.5 w-full">
            <div className="flex-1 bg-orange-500" />
            <div className="flex-1 bg-white" />
            <div className="flex-1 bg-emerald-600" />
          </div>

          {/* Watermark for Reversed / Reversal slips */}
          {isReversal && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <span className="rotate-[-24deg] rounded-xl border-[5px] border-rose-600/30 px-8 py-2 text-5xl font-black tracking-[0.22em] text-rose-600/25 uppercase">
                {payment.entryType === 'Reversal' ? 'REVERSAL' : 'REVERSED'}
              </span>
            </div>
          )}

          {/* Executive Letterhead Banner */}
          <header className="print-color-exact bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-7 py-6 text-white">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-blue-400/40 bg-white/10 text-2xl font-black tracking-tight text-white shadow-inner">
                  SC
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-300/30 bg-blue-500/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-100">
                    <ShieldCheck className="h-3 w-3" /> Authorized Citizen Service Center (CSC / Setu)
                  </div>
                  <h2 className="mt-1.5 text-xl font-extrabold uppercase tracking-wide text-white sm:text-2xl">
                    {state.settings.centerName}
                  </h2>
                  <div className="mt-2 flex flex-col gap-1 text-xs text-slate-200">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span>
                        {state.settings.address}
                        {state.settings.district ? `, Dist. ${state.settings.district}` : ''}
                        {state.settings.state ? `, ${state.settings.state}` : ''}
                        {state.settings.pincode ? ` - ${state.settings.pincode}` : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-white tabular-nums">
                        <Phone className="h-3.5 w-3.5 text-emerald-300" /> +91 {state.settings.phone}
                      </span>
                      {state.settings.email && (
                        <span className="inline-flex items-center gap-1.5 text-slate-200">
                          <Mail className="h-3.5 w-3.5 text-blue-300" /> {state.settings.email}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="shrink-0 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-left backdrop-blur-sm sm:min-w-[190px] sm:text-right">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">
                  Center Code
                </div>
                <div className="mt-0.5 text-sm font-bold tracking-wide text-white tabular-nums">
                  {state.settings.centerCode}
                </div>
                {state.settings.gstOrLicenseNo && (
                  <div className="mt-1 text-[10px] text-slate-300">{state.settings.gstOrLicenseNo}</div>
                )}
              </div>
            </div>
          </header>

          {/* Receipt Title & Metadata Strip */}
          <div className="print-color-exact flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-7 py-3.5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">
                {receiptTitle}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
                <span className="text-lg font-extrabold text-slate-900 tabular-nums">
                  {payment.receiptNumber}
                </span>
                <span
                  className={`print-color-exact inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    isReversal
                      ? 'bg-rose-100 text-rose-800 border border-rose-200'
                      : isPaidFull
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {payment.entryType === 'Reversal'
                    ? 'Reversed / Refunded'
                    : payment.isReversed
                      ? 'Reversed'
                      : isPaidFull
                        ? 'Paid in Full'
                        : 'Partial Payment'}
                </span>
              </div>
            </div>
            <div className="text-left text-xs sm:text-right">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Date &amp; Time of Issue
              </div>
              <div className="mt-0.5 font-bold text-slate-900 tabular-nums">
                {formatDateTime(payment.paidAt)}
              </div>
            </div>
          </div>

          <div className="space-y-5 px-7 py-5">
            {/* Demo notice only if still placeholder */}
            {state.settings.isDemoProfile && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800">
                Note: Update business details in Settings if needed.
              </div>
            )}

            {/* Citizen & Application 2-Column Info Cards */}
            <div className="grid gap-4 sm:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="border-b border-slate-100 pb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-blue-800">
                  Citizen / Customer Details
                </h3>
                <dl className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Full Name</dt>
                    <dd className="text-right font-bold text-slate-900">{customer?.fullName ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Customer ID</dt>
                    <dd className="font-semibold text-slate-800 tabular-nums">{customer?.customerCode ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Mobile No.</dt>
                    <dd className="font-semibold text-slate-900 tabular-nums">{customer?.mobile ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Address</dt>
                    <dd className="max-w-[200px] text-right text-slate-700">
                      {customer ? `${customer.villageOrCity}, Tal. ${customer.taluka}` : '—'}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="border-b border-slate-100 pb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-blue-800">
                  Application &amp; Service Details
                </h3>
                <dl className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Service Name</dt>
                    <dd className="max-w-[210px] text-right font-bold text-slate-900">{service?.name ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Application No.</dt>
                    <dd className="font-semibold text-blue-800 tabular-nums">{app?.appNumber ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Govt Portal / Ack</dt>
                    <dd className="text-right font-semibold text-slate-800 tabular-nums">
                      {app?.govtAckNumber ? `${app.govtAckNumber}` : app?.portalName ?? '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Expected Delivery</dt>
                    <dd className="font-semibold text-slate-800 tabular-nums">
                      {app?.expectedDeliveryDate ? formatDate(app.expectedDeliveryDate) : 'As per dept. SLA'}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            {/* Formal Itemized Fee Breakdown Table */}
            <div className="overflow-hidden rounded-xl border border-slate-300">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="print-color-exact bg-slate-900 text-left text-[11px] font-semibold uppercase tracking-wider text-white">
                    <th className="w-12 border-r border-slate-700 px-3.5 py-2.5 text-center">Sr.</th>
                    <th className="border-r border-slate-700 px-4 py-2.5">Particulars / Fee Component</th>
                    <th className="w-32 border-r border-slate-700 px-3.5 py-2.5 text-center">Code / Ref</th>
                    <th className="w-36 px-4 py-2.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  <tr className="bg-white">
                    <td className="border-r border-slate-200 px-3.5 py-3 text-center font-medium text-slate-500">1</td>
                    <td className="border-r border-slate-200 px-4 py-3">
                      <div className="font-semibold text-slate-900">Government / Statutory Fee Portion</div>
                      <div className="text-[11px] text-slate-500">
                        Official challan / portal fee ({app?.portalName ?? 'Government Portal'})
                      </div>
                    </td>
                    <td className="border-r border-slate-200 px-3.5 py-3 text-center text-slate-600">
                      {service?.code ?? 'GOVT'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatINR(payment.govtFeePortion, true)}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/40">
                    <td className="border-r border-slate-200 px-3.5 py-3 text-center font-medium text-slate-500">2</td>
                    <td className="border-r border-slate-200 px-4 py-3">
                      <div className="font-semibold text-slate-900">CSC / Setu Service &amp; Processing Charge</div>
                      <div className="text-[11px] text-slate-500">
                        Online filing, scanning, form assistance &amp; documentation support
                      </div>
                    </td>
                    <td className="border-r border-slate-200 px-3.5 py-3 text-center text-slate-600">CSC-SVC</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatINR(payment.serviceChargePortion, true)}
                    </td>
                  </tr>
                  <tr className="print-color-exact border-t-2 border-blue-900 bg-blue-50/80">
                    <td colSpan={3} className="border-r border-blue-200 px-4 py-3 text-right text-sm font-extrabold uppercase tracking-wide text-blue-950">
                      {payment.amount < 0 ? 'Total Refunded / Reversed Amount' : 'Total Amount Received (This Receipt)'}
                    </td>
                    <td className={`px-4 py-3 text-right text-base font-black ${payment.amount < 0 ? 'text-rose-700' : 'text-blue-900'}`}>
                      {formatINR(payment.amount, true)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Amount in Words Strip */}
            <div className="print-color-exact rounded-lg border border-blue-200 bg-blue-50/40 px-4 py-2.5 text-xs">
              <span className="font-bold uppercase tracking-wide text-blue-900">Amount in Words: </span>
              <span className="font-semibold italic text-slate-800">{amountToWordsINR(payment.amount)}</span>
            </div>

            {/* Payment Details, Balance Account & Signature Grid */}
            <div className="grid gap-4 sm:grid-cols-12">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:col-span-7">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-600">
                  Payment &amp; Account Summary
                </h3>
                <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-500">Payment Mode</span>
                    <div className="font-bold text-slate-900">{payment.mode}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">UTR / Ref No.</span>
                    <div className="font-bold text-slate-900">{payment.utrReference || 'Cash Drawer'}</div>
                  </div>
                  {fin && (
                    <>
                      <div>
                        <span className="text-slate-500">Total Service Fee (Net)</span>
                        <div className="font-bold text-slate-900">{formatINR(fin.totalFee, true)}</div>
                      </div>
                      <div>
                        <span className="text-slate-500">Previously Paid</span>
                        <div className="font-semibold text-slate-800">{formatINR(paymentsBeforeThis, true)}</div>
                      </div>
                      <div className="col-span-2 mt-1 flex items-center justify-between border-t border-slate-200 pt-2">
                        <span className="font-bold text-slate-700">Current Balance Due</span>
                        <span
                          className={`rounded-md px-2.5 py-0.5 text-sm font-black ${
                            fin.pendingDue > 0
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {fin.pendingDue > 0 ? formatINR(fin.pendingDue, true) : '₹0.00 (Cleared)'}
                        </span>
                      </div>
                    </>
                  )}
                </div>
                {payment.remarks && (
                  <div className="mt-2.5 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
                    <strong>Remarks:</strong> {payment.remarks}
                  </div>
                )}
                {payment.reversalReason && (
                  <div className="mt-2 rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
                    <strong>Reversal / Adjustment Reason:</strong> {payment.reversalReason}
                  </div>
                )}
              </div>

              {/* Official Stamp & Signature Box */}
              <div className="flex flex-col justify-between rounded-xl border border-slate-300 bg-white p-4 text-center sm:col-span-5">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
                  For {state.settings.centerName}
                </div>
                <div className="my-5 flex h-12 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[10px] uppercase tracking-widest text-slate-400">
                  Center Stamp / Seal
                </div>
                <div>
                  <div className="mx-auto w-40 border-t border-slate-500 pt-1 text-[11px] font-bold text-slate-900">
                    Authorized Signatory
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Issued by: {collector?.fullName ?? state.settings.ownerName}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Official Footer Band */}
          <footer className="print-color-exact border-t border-slate-200 bg-slate-50 px-7 py-3.5 text-[10px] leading-relaxed text-slate-600">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-lg">
                <div className="font-bold uppercase tracking-wide text-slate-700">Terms &amp; Important Note</div>
                <p className="mt-0.5">{state.settings.receiptFooterNote}</p>
              </div>
              <div className="shrink-0 text-left font-semibold text-slate-700 sm:text-right">
                <div>{state.settings.centerName}</div>
                <div className="tabular-nums">Helpline: +91 {state.settings.phone}</div>
              </div>
            </div>
            <div className="mt-2.5 border-t border-dashed border-slate-300 pt-2 text-center text-[10px] text-slate-500">
              This is a computer-generated official receipt issued by {state.settings.centerName}, {state.settings.address}. Thank you for visiting us!
            </div>
          </footer>
        </article>
      )}
    </Modal>
  )
}
