import { AlertTriangle, CheckCircle2, Link2, Search, ShieldAlert, Smartphone, Upload } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Badge, PaymentModeBadge, StatusBadge } from '../components/ui/Badge'
import { EmptyState } from '../components/ui/EmptyState'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/StatCard'
import { Tabs } from '../components/ui/Tabs'
import { useERP } from '../context/ERPContext'
import { formatDate, formatINR, todayISO } from '../lib/format'
import { isValidPositiveAmount, isValidUtrReference, normalizeUtr, roundCurrency } from '../lib/validation'
import type { PaymentMode, PaymentRecord, UpiSettlementRow } from '../types/erp'

export function UpiReconciliationPage() {
  const { state, matchUpiEntry, flagUpiDispute, importUpiSettlements, flagPaymentDispute } = useERP()
  const [tab, setTab] = useState<'settlements' | 'erp'>('settlements')
  const [appFilter, setAppFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [query, setQuery] = useState('')

  // Dispute modal
  const [disputeRow, setDisputeRow] = useState<UpiSettlementRow | null>(null)
  const [disputeNote, setDisputeNote] = useState('')
  const [disputePaymentTarget, setDisputePaymentTarget] = useState<PaymentRecord | null>(null)

  // Strict 1:1 Match picker modal
  const [matchRow, setMatchRow] = useState<UpiSettlementRow | null>(null)
  const [selectedPayId, setSelectedPayId] = useState('')
  const [matchError, setMatchError] = useState('')

  // Import CSV/Paste modal
  const [importOpen, setImportOpen] = useState(false)
  const [importFeedback, setImportFeedback] = useState<string | null>(null)
  const [csvText, setCsvText] = useState(
    `${todayISO()},Google Pay,636099112233,SURESH JADHAV,250\n${todayISO()},PhonePe,636088221144,ROHAN BHOSALE,150`,
  )

  const upiPayments = useMemo(
    () => state.payments.filter((p) => p.mode !== 'Cash' && p.entryType !== 'Reversal' && !p.isReversed),
    [state.payments],
  )

  const matchedPaymentIds = useMemo(
    () =>
      new Set(
        state.upiSettlements
          .filter((u) => u.status === 'Matched' && u.matchedPaymentId)
          .map((u) => u.matchedPaymentId!),
      ),
    [state.upiSettlements],
  )

  // Detect any duplicate UTRs already present in data
  const duplicateUtrSet = useMemo(() => {
    const counts = new Map<string, number>()
    for (const u of state.upiSettlements) {
      const k = normalizeUtr(u.utrReference)
      counts.set(k, (counts.get(k) ?? 0) + 1)
    }
    return new Set([...counts.entries()].filter(([, c]) => c > 1).map(([k]) => k))
  }, [state.upiSettlements])

  const stats = useMemo(() => {
    const erpTotal = roundCurrency(upiPayments.reduce((s, p) => s + p.amount, 0))
    const settledTotal = roundCurrency(state.upiSettlements.reduce((s, u) => s + u.amount, 0))
    const matched = state.upiSettlements.filter((u) => u.status === 'Matched').length
    const unmatched = state.upiSettlements.filter((u) => u.status === 'Unmatched').length
    const disputed = state.upiSettlements.filter((u) => u.status === 'Disputed').length
    return { erpTotal, settledTotal, variance: roundCurrency(settledTotal - erpTotal), matched, unmatched, disputed }
  }, [upiPayments, state.upiSettlements])

  const filteredSettlements = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.upiSettlements.filter((u) => {
      if (appFilter !== 'ALL' && u.app !== appFilter) return false
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false
      if (!q) return true
      return (
        u.utrReference.toLowerCase().includes(q) ||
        u.payerName.toLowerCase().includes(q) ||
        (u.note ?? '').toLowerCase().includes(q)
      )
    })
  }, [state.upiSettlements, appFilter, statusFilter, query])

  const filteredErp = useMemo(() => {
    const q = query.trim().toLowerCase()
    return upiPayments.filter((p) => {
      if (appFilter !== 'ALL' && p.mode !== appFilter) return false
      if (statusFilter !== 'ALL' && p.reconciliationStatus !== statusFilter) return false
      if (!q) return true
      const cust = state.customers.find((c) => c.id === p.customerId)
      return (
        p.receiptNumber.toLowerCase().includes(q) ||
        (p.utrReference ?? '').toLowerCase().includes(q) ||
        (cust?.fullName ?? '').toLowerCase().includes(q)
      )
    })
  }, [upiPayments, state.customers, appFilter, statusFilter, query])

  const csvPreviewValidation = useMemo(() => {
    const existingUtrs = new Set(state.upiSettlements.map((u) => normalizeUtr(u.utrReference)))
    const seenBatch = new Set<string>()
    let valid = 0
    let duplicates = 0
    let invalid = 0

    for (const rawLine of csvText.split(/\r?\n/)) {
      if (!rawLine.trim()) continue
      const parts = rawLine.split(',').map((s) => s.trim())
      if (parts.length < 5) {
        invalid += 1
        continue
      }
      const [, , utrRaw, , amtStr] = parts
      const utr = normalizeUtr(utrRaw)
      if (!isValidUtrReference(utr) || !isValidPositiveAmount(amtStr)) {
        invalid += 1
        continue
      }
      if (existingUtrs.has(utr) || seenBatch.has(utr)) {
        duplicates += 1
        continue
      }
      seenBatch.add(utr)
      valid += 1
    }
    return { valid, duplicates, invalid }
  }, [csvText, state.upiSettlements])

  const handleImport = (e: FormEvent) => {
    e.preventDefault()
    const rows: Omit<UpiSettlementRow, 'id' | 'status'>[] = []
    for (const rawLine of csvText.split(/\r?\n/)) {
      if (!rawLine.trim()) continue
      const parts = rawLine.split(',').map((s) => s.trim())
      if (parts.length < 5) continue
      const [date, appRaw, utrRaw, payer, amtStr] = parts
      const amt = Number(amtStr)
      if (!utrRaw || !Number.isFinite(amt)) continue
      const app: Exclude<PaymentMode, 'Cash'> =
        appRaw.toLowerCase().includes('phone')
          ? 'PhonePe'
          : appRaw.toLowerCase().includes('google') || appRaw.toLowerCase().includes('gpay')
            ? 'Google Pay'
            : 'Other UPI'
      rows.push({
        settlementDate: date || todayISO(),
        app,
        utrReference: normalizeUtr(utrRaw),
        payerName: payer || 'UPI Payer',
        amount: amt,
        note: 'Imported from settlement sheet',
      })
    }
    const res = importUpiSettlements(rows)
    setImportFeedback(
      `Imported ${res.imported} row(s). Blocked ${res.skippedDuplicates} duplicate UTR(s) and ${res.skippedInvalid} invalid row(s).`,
    )
    if (res.imported > 0 && res.skippedDuplicates === 0 && res.skippedInvalid === 0) {
      setImportOpen(false)
      setImportFeedback(null)
    }
  }

  const getMatchCompatibility = (settlement: UpiSettlementRow, payment: PaymentRecord) => {
    const reasons: string[] = []
    if (matchedPaymentIds.has(payment.id) || payment.reconciliationStatus === 'Matched') {
      reasons.push('Already matched to another settlement')
    }
    if (settlement.app !== payment.mode) {
      reasons.push(`Mode mismatch (${settlement.app} vs ${payment.mode})`)
    }
    if (Math.abs(roundCurrency(settlement.amount) - roundCurrency(payment.amount)) >= 0.01) {
      reasons.push(`Amount mismatch (₹${settlement.amount} vs ₹${payment.amount})`)
    }
    if (!payment.utrReference || normalizeUtr(settlement.utrReference) !== normalizeUtr(payment.utrReference)) {
      reasons.push(`UTR mismatch (${settlement.utrReference} vs ${payment.utrReference || 'missing'})`)
    }
    return { ok: reasons.length === 0, reasons }
  }

  const openMatchModal = (row: UpiSettlementRow) => {
    setMatchRow(row)
    setMatchError('')
    const exactCandidate = upiPayments.find((p) => getMatchCompatibility(row, p).ok)
    setSelectedPayId(exactCandidate?.id ?? '')
  }

  const handleConfirmMatch = () => {
    if (!matchRow || !selectedPayId) {
      setMatchError('Select an eligible ERP UPI receipt.')
      return
    }
    const res = matchUpiEntry(matchRow.id, selectedPayId)
    if (!res.ok) {
      setMatchError(res.error ?? 'Match rejected by validation.')
      return
    }
    setMatchRow(null)
    setMatchError('')
  }

  const selectedCandidate =
    matchRow && selectedPayId ? upiPayments.find((p) => p.id === selectedPayId) ?? null : null
  const selectedCompat =
    matchRow && selectedCandidate ? getMatchCompatibility(matchRow, selectedCandidate) : null

  return (
    <div className="space-y-5">
      <PageHeader
        title="UPI Reconciliation"
        subtitle="Strict 1:1 matching across Google Pay, PhonePe & Other UPI • Exact amount, mode & UTR required"
        actions={
          <button
            type="button"
            onClick={() => {
              setImportFeedback(null)
              setImportOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Upload className="h-4 w-4" /> Import Settlement CSV
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="ERP UPI Total" value={formatINR(stats.erpTotal)} sublabel={`${upiPayments.length} active UPI receipts`} accent="blue" icon={<Smartphone className="h-5 w-5" />} />
        <StatCard label="Bank / App Settled" value={formatINR(stats.settledTotal)} sublabel={`${state.upiSettlements.length} settlement rows`} accent="emerald" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard
          label="Net Variance"
          value={`${stats.variance >= 0 ? '+' : ''}${formatINR(stats.variance)}`}
          sublabel="Settled minus ERP total"
          accent={stats.variance === 0 ? 'emerald' : 'amber'}
        />
        <StatCard
          label="Needs Action"
          value={`${stats.unmatched + stats.disputed}`}
          sublabel={`${stats.unmatched} unmatched • ${stats.disputed} disputed`}
          accent={stats.disputed > 0 ? 'rose' : 'amber'}
          icon={<AlertTriangle className="h-5 w-5" />}
        />
      </div>

      {(stats.disputed > 0 || stats.unmatched > 0 || duplicateUtrSet.size > 0) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong>Reconciliation Guards Active:</strong> Direct manual &ldquo;Mark Matched&rdquo; bypass has been disabled.
            Every match enforces exact <strong>UTR + Payment Mode + Amount + 1:1 pairing</strong>.
            {stats.disputed > 0 && ` Currently ${stats.disputed} disputed row(s) require manual bank/app verification.`}
            {duplicateUtrSet.size > 0 && ` Warning: ${duplicateUtrSet.size} duplicate UTR(s) detected in feed!`}
          </div>
        </div>
      )}

      <Tabs
        ariaLabel="UPI reconciliation view"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'settlements', label: 'Settlement Feed', count: state.upiSettlements.length },
          { id: 'erp', label: 'ERP Receipts', count: upiPayments.length },
        ]}
      />

      <search className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="erp-input pl-9"
            placeholder="Search UTR reference, payer, or receipt #..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select aria-label="UPI App filter" className="erp-select sm:w-44" value={appFilter} onChange={(e) => setAppFilter(e.target.value)}>
          <option value="ALL">All UPI Apps</option>
          <option value="Google Pay">Google Pay</option>
          <option value="PhonePe">PhonePe</option>
          <option value="Other UPI">Other UPI</option>
        </select>
        <select aria-label="Reconciliation status filter" className="erp-select sm:w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Statuses</option>
          <option value="Matched">Matched</option>
          <option value="Unmatched">Unmatched</option>
          <option value="Disputed">Disputed</option>
        </select>
      </search>

      {tab === 'settlements' ? (
        filteredSettlements.length === 0 ? (
          <EmptyState icon={<Smartphone className="h-6 w-6" />} title="No settlement rows match" description="Try clearing filters or import a settlement batch." />
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div tabIndex={0} role="region" aria-label="UPI settlement rows" className="erp-table-wrapper">
              <table className="erp-table stack-mobile">
                <thead>
                  <tr>
                    <th scope="col">UTR Ref</th>
                    <th scope="col">Date & App</th>
                    <th scope="col">Payer</th>
                    <th scope="col" className="!text-end">Settled</th>
                    <th scope="col">Status</th>
                    <th scope="col">Matched Receipt</th>
                    <th scope="col" className="!text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSettlements.map((row) => {
                    const matchedPay = state.payments.find((p) => p.id === row.matchedPaymentId)
                    const exactMatch =
                      !matchedPay
                        ? upiPayments.find((p) => getMatchCompatibility(row, p).ok)
                        : undefined
                    const sameUtrDifferentAmt =
                      !matchedPay && !exactMatch
                        ? upiPayments.find(
                            (p) =>
                              p.utrReference &&
                              normalizeUtr(p.utrReference) === normalizeUtr(row.utrReference),
                          )
                        : undefined
                    const isDup = duplicateUtrSet.has(normalizeUtr(row.utrReference))

                    return (
                      <tr key={row.id}>
                        <th scope="row">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
                            {row.utrReference}
                            {isDup && <Badge tone="rose">Dup UTR</Badge>}
                          </div>
                          {row.note && <div className="max-w-[200px] truncate text-[11px] font-normal text-slate-500">{row.note}</div>}
                        </th>
                        <td data-label="Date & App">
                          <div className="flex flex-col items-end gap-1 sm:items-start">
                            <PaymentModeBadge mode={row.app} />
                            <span className="text-[11px] text-slate-500 tabular-nums">{formatDate(row.settlementDate)}</span>
                          </div>
                        </td>
                        <td data-label="Payer" className="text-xs font-medium text-slate-800">{row.payerName}</td>
                        <td data-label="Settled" className="text-end font-bold text-slate-900 tabular-nums">{formatINR(row.amount)}</td>
                        <td data-label="Status"><StatusBadge status={row.status} /></td>
                        <td data-label="Receipt" className="text-xs tabular-nums">
                          {matchedPay ? (
                            <span className="font-semibold text-emerald-700">{matchedPay.receiptNumber}</span>
                          ) : exactMatch ? (
                            <span className="font-medium text-blue-600">Exact: {exactMatch.receiptNumber}</span>
                          ) : sameUtrDifferentAmt ? (
                            <span className="font-semibold text-rose-600">
                              Mismatch vs {sameUtrDifferentAmt.receiptNumber} ({formatINR(sameUtrDifferentAmt.amount)})
                            </span>
                          ) : (
                            <span className="text-slate-400">Unlinked</span>
                          )}
                        </td>
                        <td data-label="Actions" className="text-end">
                          <div className="flex items-center justify-end gap-1.5">
                            {row.status !== 'Matched' && exactMatch && (
                              <button
                                type="button"
                                onClick={() => matchUpiEntry(row.id, exactMatch.id)}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                              >
                                <Link2 className="h-3 w-3" /> Match
                              </button>
                            )}
                            {row.status !== 'Matched' && !exactMatch && (
                              <button
                                type="button"
                                onClick={() => openMatchModal(row)}
                                className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                              >
                                Verify
                              </button>
                            )}
                            {row.status !== 'Disputed' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDisputeRow(row)
                                  setDisputePaymentTarget(null)
                                  setDisputeNote(row.note ?? '')
                                }}
                                className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                Flag
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div tabIndex={0} role="region" aria-label="ERP UPI receipts" className="erp-table-wrapper">
            <table className="erp-table stack-mobile">
              <thead>
                <tr>
                  <th scope="col">Receipt #</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Mode & UTR</th>
                  <th scope="col" className="!text-end">Amount</th>
                  <th scope="col">Recon</th>
                  <th scope="col">Linked Settlement</th>
                  <th scope="col" className="!text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredErp.map((p) => {
                  const cust = state.customers.find((c) => c.id === p.customerId)
                  const linkedSettlement = state.upiSettlements.find(
                    (u) => u.matchedPaymentId === p.id && u.status === 'Matched',
                  )
                  return (
                    <tr key={p.id}>
                      <th scope="row">
                        <div className="font-semibold text-slate-900 tabular-nums">{p.receiptNumber}</div>
                        <div className="text-[11px] font-normal text-slate-500">{formatDate(p.paidAt)}</div>
                      </th>
                      <td data-label="Customer" className="text-xs font-medium text-slate-800">{cust?.fullName}</td>
                      <td data-label="Mode & UTR">
                        <div className="flex flex-col items-end gap-0.5 sm:items-start">
                          <PaymentModeBadge mode={p.mode} />
                          <span className={`text-[11px] tabular-nums ${p.utrReference && isValidUtrReference(p.utrReference) ? 'text-slate-500' : 'font-semibold text-rose-600'}`}>
                            {p.utrReference ?? 'Missing UTR'}
                          </span>
                        </div>
                      </td>
                      <td data-label="Amount" className="text-end font-bold text-slate-900 tabular-nums">{formatINR(p.amount)}</td>
                      <td data-label="Recon"><StatusBadge status={p.reconciliationStatus} /></td>
                      <td data-label="Settlement" className="text-xs tabular-nums">
                        {linkedSettlement ? (
                          <span className="font-semibold text-emerald-700">{linkedSettlement.utrReference}</span>
                        ) : (
                          <span className="text-slate-400">Match via Settlement Feed</span>
                        )}
                      </td>
                      <td data-label="Action" className="text-end">
                        {p.reconciliationStatus !== 'Disputed' && p.reconciliationStatus !== 'Matched' && (
                          <button
                            type="button"
                            onClick={() => {
                              setDisputeRow(null)
                              setDisputePaymentTarget(p)
                              setDisputeNote(p.remarks ?? '')
                            }}
                            className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            Flag Dispute
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Strict 1:1 Verify & Match Modal */}
      <Modal
        open={Boolean(matchRow)}
        onClose={() => {
          setMatchRow(null)
          setMatchError('')
        }}
        title="Verify 1:1 Settlement Match"
        subtitle={matchRow ? `UTR ${matchRow.utrReference} • ${matchRow.app} • ${formatINR(matchRow.amount)}` : undefined}
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setMatchRow(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedPayId || (selectedCompat !== null && !selectedCompat.ok)}
              onClick={handleConfirmMatch}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              Confirm Exact Match
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Select ERP UPI Receipt" htmlFor="upi-link-sel">
            <select
              id="upi-link-sel"
              className="erp-select"
              value={selectedPayId}
              onChange={(e) => {
                setSelectedPayId(e.target.value)
                setMatchError('')
              }}
            >
              <option value="">Select receipt to validate...</option>
              {upiPayments.map((p) => {
                const alreadyMatched = matchedPaymentIds.has(p.id)
                return (
                  <option key={p.id} value={p.id} disabled={alreadyMatched}>
                    {p.receiptNumber} — {formatINR(p.amount)} • {p.mode} • UTR {p.utrReference ?? 'none'}
                    {alreadyMatched ? ' [Already Matched]' : ''}
                  </option>
                )
              })}
            </select>
          </FormField>

          {selectedCompat && !selectedCompat.ok && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
              <div className="font-bold">Match Blocked — Validation Failed:</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {selectedCompat.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {selectedCompat && selectedCompat.ok && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> Exact match verified: UTR, payment mode, amount, and 1:1 pairing all match!
            </div>
          )}

          {matchError && <p role="alert" className="text-xs font-semibold text-rose-600">{matchError}</p>}
        </div>
      </Modal>

      {/* Flag Dispute Modal (works for either settlement row or ERP payment) */}
      <Modal
        open={Boolean(disputeRow || disputePaymentTarget)}
        onClose={() => {
          setDisputeRow(null)
          setDisputePaymentTarget(null)
        }}
        title="Flag UPI Discrepancy"
        subtitle={
          disputeRow
            ? `UTR ${disputeRow.utrReference} • ${formatINR(disputeRow.amount)}`
            : disputePaymentTarget
              ? `${disputePaymentTarget.receiptNumber} • ${formatINR(disputePaymentTarget.amount)}`
              : undefined
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setDisputeRow(null)
                setDisputePaymentTarget(null)
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={disputeNote.trim().length < 5}
              onClick={() => {
                if (disputeRow) flagUpiDispute(disputeRow.id, disputeNote.trim())
                else if (disputePaymentTarget) flagPaymentDispute(disputePaymentTarget.id, disputeNote.trim())
                setDisputeRow(null)
                setDisputePaymentTarget(null)
              }}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              Flag Dispute
            </button>
          </>
        }
      >
        <FormField label="Mandatory Discrepancy Note (min 5 chars)" htmlFor="upi-disp-note" required>
          <textarea
            id="upi-disp-note"
            rows={3}
            className="erp-textarea"
            value={disputeNote}
            onChange={(e) => setDisputeNote(e.target.value)}
            placeholder="Describe short credit, wrong UTR, or duplicate payment..."
          />
        </FormField>
      </Modal>

      {/* Import CSV Modal with Live Duplicate & UTR Check */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import UPI Settlement CSV"
        subtitle="Format: YYYY-MM-DD, App (Google Pay / PhonePe / Other UPI), UTR, Payer Name, Amount"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setImportOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">
              Cancel
            </button>
            <button
              type="submit"
              form="upi-import-form"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Import Valid Rows ({csvPreviewValidation.valid})
            </button>
          </>
        }
      >
        <form id="upi-import-form" onSubmit={handleImport} className="space-y-3">
          <FormField label="Settlement CSV Rows" htmlFor="upi-csv">
            <textarea
              id="upi-csv"
              rows={5}
              className="erp-textarea font-mono text-xs"
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value)
                setImportFeedback(null)
              }}
            />
          </FormField>
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge tone="emerald">Valid new: {csvPreviewValidation.valid}</Badge>
            <Badge tone={csvPreviewValidation.duplicates > 0 ? 'amber' : 'slate'}>
              Duplicate UTRs blocked: {csvPreviewValidation.duplicates}
            </Badge>
            <Badge tone={csvPreviewValidation.invalid > 0 ? 'rose' : 'slate'}>
              Invalid rows blocked: {csvPreviewValidation.invalid}
            </Badge>
          </div>
          {importFeedback && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              {importFeedback}
            </div>
          )}
        </form>
      </Modal>
    </div>
  )
}
