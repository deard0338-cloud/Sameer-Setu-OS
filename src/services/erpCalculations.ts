// Pure, centralized financial & operational calculations
// Ensures 100% consistency across Dashboard, Applications, Pending Dues, Payments,
// Cash Book, UPI Reconciliation, Daily Closing, Receipts, and Reports.

import { daysBetween, todayISO } from '../lib/format'
import { roundCurrency } from '../lib/validation'
import type { Application, ERPState, PaymentRecord } from '../types/erp'

export interface ApplicationFinancials {
  totalFee: number
  govtFee: number
  serviceCharge: number
  discount: number
  totalPaid: number
  govtFeePaid: number
  serviceChargePaid: number
  pendingDue: number
  govtFeeDue: number
  serviceChargeDue: number
  activePaymentCount: number
  ageingDays: number
  ageingBucket: '0–7 days' | '8–15 days' | '16–30 days' | '30+ days'
}

export function getApplicationPayments(payments: PaymentRecord[], applicationId: string): PaymentRecord[] {
  return payments
    .filter((p) => p.applicationId === applicationId)
    .sort((a, b) => a.paidAt.localeCompare(b.paidAt))
}

export function calcApplicationFinancials(app: Application, payments: PaymentRecord[]): ApplicationFinancials {
  // Net of payments, positive/negative adjustments, and reversal entries (since reversals store negative amounts!)
  const related = payments.filter((p) => p.applicationId === app.id)
  const totalPaid = related.reduce((sum, p) => sum + p.amount, 0)
  const govtFeePaid = related.reduce((sum, p) => sum + p.govtFeePortion, 0)
  const serviceChargePaid = related.reduce((sum, p) => sum + p.serviceChargePortion, 0)

  // Rejected apps with full reversal have zero net obligation unless overridden
  const netObligation = app.status === 'Rejected' && totalPaid <= 0 ? 0 : app.totalFee
  const pendingDue = Math.max(0, netObligation - totalPaid)
  const govtFeeDue = Math.max(0, Math.min(pendingDue, app.govtFee - govtFeePaid))
  const serviceChargeDue = Math.max(0, pendingDue - govtFeeDue)

  const ageingDays = Math.max(0, daysBetween(app.submittedDate, todayISO()))
  const ageingBucket: ApplicationFinancials['ageingBucket'] =
    ageingDays <= 7 ? '0–7 days' : ageingDays <= 15 ? '8–15 days' : ageingDays <= 30 ? '16–30 days' : '30+ days'

  return {
    totalFee: netObligation,
    govtFee: app.govtFee,
    serviceCharge: app.serviceCharge,
    discount: app.discount,
    totalPaid,
    govtFeePaid,
    serviceChargePaid,
    pendingDue,
    govtFeeDue,
    serviceChargeDue,
    activePaymentCount: related.filter((p) => p.entryType === 'Payment' && !p.isReversed).length,
    ageingDays,
    ageingBucket,
  }
}

export function allocatePaymentSplit(
  app: Application,
  existingPayments: PaymentRecord[],
  paymentAmount: number,
): { govtFeePortion: number; serviceChargePortion: number } {
  const fin = calcApplicationFinancials(app, existingPayments)
  const govtPortion = Math.max(0, Math.min(paymentAmount, fin.govtFeeDue))
  const servicePortion = Math.max(0, paymentAmount - govtPortion)
  return {
    govtFeePortion: Math.round(govtPortion * 100) / 100,
    serviceChargePortion: Math.round(servicePortion * 100) / 100,
  }
}

export function calcDayCashSummary(state: ERPState, date: string) {
  const dayEntries = state.cashBook.filter((e) => e.date === date)
  const openingEntry = dayEntries.find((e) => e.type === 'Opening Float')
  const openingCash = openingEntry ? openingEntry.cashIn : state.settings.rules.openingCashDefault
  const cashReceipts = dayEntries
    .filter((e) => e.type === 'Customer Receipt')
    .reduce((s, e) => s + e.cashIn, 0)
  const cashRefunds = dayEntries
    .filter((e) => e.type === 'Reversal Refund')
    .reduce((s, e) => s + e.cashOut, 0)
  const cashExpenses = dayEntries
    .filter((e) => e.type === 'Expense')
    .reduce((s, e) => s + e.cashOut, 0)
  const cashBankDeposits = dayEntries
    .filter((e) => e.type === 'Bank Deposit' || e.type === 'Owner Withdrawal')
    .reduce((s, e) => s + e.cashOut, 0)
  const otherAdjustmentsIn = dayEntries
    .filter((e) => e.type === 'Adjustment')
    .reduce((s, e) => s + e.cashIn, 0)
  const otherAdjustmentsOut = dayEntries
    .filter((e) => e.type === 'Adjustment')
    .reduce((s, e) => s + e.cashOut, 0)

  const expectedCash =
    openingCash + cashReceipts + otherAdjustmentsIn - cashRefunds - cashExpenses - cashBankDeposits - otherAdjustmentsOut

  return {
    openingCash,
    cashReceipts,
    cashRefunds,
    cashExpenses,
    cashBankDeposits,
    otherAdjustmentsIn,
    otherAdjustmentsOut,
    expectedCash,
    entries: dayEntries,
  }
}

export function calcDayCollectionBreakdown(payments: PaymentRecord[], date: string) {
  const dayPayments = payments.filter((p) => p.paidAt.slice(0, 10) === date)
  const total = dayPayments.reduce((s, p) => s + p.amount, 0)
  const govtFees = dayPayments.reduce((s, p) => s + p.govtFeePortion, 0)
  const serviceCharges = dayPayments.reduce((s, p) => s + p.serviceChargePortion, 0)
  const cash = dayPayments.filter((p) => p.mode === 'Cash').reduce((s, p) => s + p.amount, 0)
  const googlePay = dayPayments.filter((p) => p.mode === 'Google Pay').reduce((s, p) => s + p.amount, 0)
  const phonePe = dayPayments.filter((p) => p.mode === 'PhonePe').reduce((s, p) => s + p.amount, 0)
  const otherUpi = dayPayments.filter((p) => p.mode === 'Other UPI').reduce((s, p) => s + p.amount, 0)
  return {
    total,
    govtFees,
    serviceCharges,
    cash,
    googlePay,
    phonePe,
    otherUpi,
    upiTotal: googlePay + phonePe + otherUpi,
    count: dayPayments.length,
  }
}

export function calcTotalPendingDues(state: ERPState) {
  let totalDue = 0
  let govtFeeDue = 0
  let serviceChargeDue = 0
  let count = 0
  for (const app of state.applications) {
    const fin = calcApplicationFinancials(app, state.payments)
    if (fin.pendingDue > 0) {
      totalDue = roundCurrency(totalDue + fin.pendingDue)
      govtFeeDue = roundCurrency(govtFeeDue + fin.govtFeeDue)
      serviceChargeDue = roundCurrency(serviceChargeDue + fin.serviceChargeDue)
      count += 1
    }
  }
  return { totalDue, govtFeeDue, serviceChargeDue, count }
}

/**
 * Verifies Cash Book vs Payments Ledger cash totals for a given date.
 * Ensures financial integrity across both ledgers.
 */
export function verifyCashBookVsPayments(state: ERPState, date: string) {
  const cashBookSummary = calcDayCashSummary(state, date)
  const dayCashPayments = state.payments.filter((p) => p.mode === 'Cash' && p.paidAt.slice(0, 10) === date)
  const paymentsCashIn = roundCurrency(
    dayCashPayments.filter((p) => p.entryType === 'Payment' || (p.entryType === 'Adjustment' && p.amount > 0)).reduce((s, p) => s + p.amount, 0),
  )
  const paymentsCashOut = roundCurrency(
    dayCashPayments.filter((p) => p.entryType === 'Reversal' || (p.entryType === 'Adjustment' && p.amount < 0)).reduce((s, p) => s + Math.abs(p.amount), 0),
  )
  const cashBookReceiptsIn = roundCurrency(cashBookSummary.cashReceipts)
  const cashBookRefundsOut = roundCurrency(cashBookSummary.cashRefunds)
  const netPaymentsCash = roundCurrency(paymentsCashIn - paymentsCashOut)
  const netCashBookReceipts = roundCurrency(cashBookReceiptsIn - cashBookRefundsOut)
  const difference = roundCurrency(netCashBookReceipts - netPaymentsCash)

  return {
    paymentsCashIn,
    paymentsCashOut,
    netPaymentsCash,
    cashBookReceiptsIn,
    cashBookRefundsOut,
    netCashBookReceipts,
    difference,
    isBalanced: Math.abs(difference) < 0.01,
  }
}
