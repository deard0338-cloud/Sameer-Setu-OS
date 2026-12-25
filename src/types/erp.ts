// SETU SMART ERP — Core Domain Types
// Designed cleanly for seamless Phase 2 migration to Supabase PostgreSQL + Auth + Storage
// and Phase 3 n8n Cloud Webhook / WhatsApp Business API / Email automation.

export type EmployeeRole = 'Admin' | 'Senior Operator' | 'Operator' | 'Accountant'

export interface Employee {
  id: string
  code: string
  /** Planned Phase 2 Supabase Auth user UUID (auth.users.id) */
  authUserId?: string
  fullName: string
  email: string
  phone: string
  role: EmployeeRole
  active: boolean
  joinedAt: string
  dailyCashLimit: number
  avatarColor: string
  permissions: {
    canReversePayments: boolean
    canCloseDay: boolean
    canEditServices: boolean
    canViewReports: boolean
    canManageEmployees: boolean
  }
}

export type KycStatus = 'Verified' | 'Partial' | 'Pending'
export type CustomerCategory = 'Individual' | 'Student' | 'Farmer' | 'Business' | 'Senior Citizen'

export interface Customer {
  id: string
  customerCode: string
  fullName: string
  mobile: string
  altMobile?: string
  email?: string
  category: CustomerCategory
  address: string
  villageOrCity: string
  taluka: string
  pincode: string
  aadhaarLast4?: string
  panMasked?: string
  kycStatus: KycStatus
  notes?: string
  createdAt: string
  updatedAt: string
}

export type DocumentType =
  | 'Aadhaar Card'
  | 'PAN Card'
  | 'Ration Card'
  | 'Passport Photo'
  | 'Signature'
  | 'School LC / Bonafide'
  | 'Income Proof'
  | 'Bank Passbook'
  | 'Land Record (7/12)'
  | 'Electricity Bill'
  | 'Caste / Old Certificate'
  | 'Birth / Death Proof'
  | 'Business Registration'
  | 'Other'

export type DocumentStatus = 'Verified' | 'Pending Verification' | 'Expired' | 'Rejected'

export interface VaultDocument {
  id: string
  customerId: string
  /** Deprecated single link retained for backward compatibility; use linkedApplicationIds */
  applicationId?: string
  /** Supports linking one customer document to multiple applications */
  linkedApplicationIds?: string[]
  docType: DocumentType
  fileName: string
  fileSizeKB: number
  mimeType: string
  status: DocumentStatus
  /** Indicates local preview status — Phase 1 does NOT permanently store files */
  uploadState?: 'local-session-only' | 'metadata-only' | 'pending-supabase-upload'
  expiryDate?: string
  /** Planned Phase 2 Supabase Private Storage path (no live connection yet) */
  storagePath: string
  uploadedBy: string
  uploadedAt: string
  verifiedBy?: string
  remarks?: string
}

export type ServiceCategory =
  | 'Certificates'
  | 'Identity & KYC'
  | 'Revenue & Land'
  | 'Licenses & Permits'
  | 'Welfare Schemes'
  | 'Tax & Filing'

export interface ServiceItem {
  id: string
  code: string
  name: string
  category: ServiceCategory
  govtFee: number
  serviceCharge: number
  turnaroundDays: number
  requiredDocs: DocumentType[]
  portalName: string
  active: boolean
  description?: string
}

export type ApplicationStatus =
  | 'New'
  | 'Docs Pending'
  | 'Submitted'
  | 'In Process'
  | 'Ready'
  | 'Delivered'
  | 'On Hold'
  | 'Rejected'

export interface ApplicationNote {
  id: string
  text: string
  authorId: string
  authorName: string
  createdAt: string
}

export interface Application {
  id: string
  appNumber: string
  customerId: string
  serviceId: string
  status: ApplicationStatus
  assignedTo: string
  govtFee: number
  serviceCharge: number
  discount: number
  /** Effective net payable = govtFee + serviceCharge - discount */
  totalFee: number
  feeOverrideReason?: string
  govtAckNumber?: string
  portalName: string
  submittedDate: string
  followUpDate: string
  expectedDeliveryDate: string
  deliveredDate?: string
  priority: 'Normal' | 'Urgent'
  docsChecklist: { docType: DocumentType; received: boolean }[]
  notes: ApplicationNote[]
  createdBy: string
  createdAt: string
  updatedAt: string
}

export type PaymentMode = 'Cash' | 'Google Pay' | 'PhonePe' | 'Other UPI'

export type PaymentEntryType = 'Payment' | 'Reversal' | 'Adjustment'

export type ReconciliationStatus = 'Matched' | 'Unmatched' | 'Disputed' | 'Not Applicable'

export interface PaymentRecord {
  id: string
  receiptNumber: string
  applicationId: string
  customerId: string
  entryType: PaymentEntryType
  /** Positive for Payment/positive Adjustment, negative for Reversal/deduction Adjustment */
  amount: number
  govtFeePortion: number
  serviceChargePortion: number
  mode: PaymentMode
  utrReference?: string
  upiSenderName?: string
  reconciliationStatus: ReconciliationStatus
  reconciledAt?: string
  reconciledBy?: string
  /** If this is a Reversal or Adjustment, references the original payment ID */
  linkedPaymentId?: string
  /** Set on original payment when reversed so UI clearly marks it as reversed without deletion */
  isReversed?: boolean
  reversalReason?: string
  remarks?: string
  collectedBy: string
  paidAt: string
}

export type CashEntryType =
  | 'Opening Float'
  | 'Customer Receipt'
  | 'Expense'
  | 'Bank Deposit'
  | 'Reversal Refund'
  | 'Adjustment'
  | 'Owner Withdrawal'

export interface CashBookEntry {
  id: string
  date: string
  timestamp: string
  type: CashEntryType
  referenceNo: string
  description: string
  cashIn: number
  cashOut: number
  linkedPaymentId?: string
  linkedExpenseId?: string
  recordedBy: string
  isAdjustment?: boolean
}

export type ExpenseCategory =
  | 'Rent'
  | 'Electricity'
  | 'Internet'
  | 'Printing & Stationery'
  | 'Portal Wallet Top-up'
  | 'Staff Salary'
  | 'Refreshments'
  | 'Maintenance'
  | 'Other'

export interface ExpenseRecord {
  id: string
  expenseNo: string
  date: string
  category: ExpenseCategory
  description: string
  vendor: string
  amount: number
  mode: PaymentMode | 'Bank Transfer'
  referenceNo?: string
  recordedBy: string
  entryType: 'Expense' | 'Reversal'
  linkedExpenseId?: string
  isReversed?: boolean
  reversalReason?: string
  createdAt: string
}

export interface UpiSettlementRow {
  id: string
  settlementDate: string
  app: Exclude<PaymentMode, 'Cash'>
  utrReference: string
  payerName: string
  amount: number
  matchedPaymentId?: string
  status: 'Matched' | 'Unmatched' | 'Disputed'
  note?: string
}

export interface DailyClosingRecord {
  id: string
  date: string
  revision?: number
  openingCash: number
  cashReceipts: number
  cashRefunds: number
  cashExpenses: number
  cashBankDeposits: number
  expectedCash: number
  actualCash: number
  variance: number
  denominations: Record<string, number>
  upiTotals: {
    googlePay: number
    phonePe: number
    otherUpi: number
    unmatchedCount: number
  }
  totalApplicationsCreated: number
  remarks?: string
  status: 'Closed' | 'Closed with Variance' | 'Reopened'
  closedBy: string
  closedAt: string
  reopenedBy?: string
  reopenedAt?: string
  reopenedReason?: string
}

export type NotificationType =
  | 'Follow-up Due'
  | 'Overdue Application'
  | 'Pending Due'
  | 'UPI Discrepancy'
  | 'Daily Closing'
  | 'Document Alert'
  | 'System / Automation'

export interface NotificationItem {
  id: string
  type: NotificationType
  severity: 'info' | 'warning' | 'critical' | 'success'
  title: string
  message: string
  relatedRoute?: string
  relatedEntityId?: string
  channelReadiness: ('In-App' | 'WhatsApp' | 'Email')[]
  read: boolean
  createdAt: string
}

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'STATUS_CHANGE'
  | 'PAYMENT_RECORDED'
  | 'REVERSAL_CREATED'
  | 'ADJUSTMENT_CREATED'
  | 'RECONCILE_MATCH'
  | 'RECONCILE_DISPUTE'
  | 'DAY_CLOSED'
  | 'DAY_REOPENED'
  | 'DOC_UPLOADED'
  | 'DOC_VERIFIED'
  | 'SETTINGS_UPDATED'

export interface AuditLog {
  id: string
  timestamp: string
  actorId: string
  actorName: string
  action: AuditAction
  entityType:
    | 'Customer'
    | 'Application'
    | 'Payment'
    | 'CashBook'
    | 'Expense'
    | 'UPI'
    | 'Document'
    | 'Service'
    | 'Employee'
    | 'DailyClosing'
    | 'Settings'
  entityId: string
  summary: string
  before?: Record<string, unknown>
  after?: Record<string, unknown>
}

export interface CenterSettings {
  /** True while placeholder sample center details are still in use */
  isDemoProfile?: boolean
  centerName: string
  centerCode: string
  ownerName: string
  phone: string
  email: string
  address: string
  district: string
  state: string
  pincode: string
  gstOrLicenseNo: string
  receiptPrefix: string
  appPrefix: string
  receiptFooterNote: string
  rules: {
    allowPartialPayments: boolean
    requireUtrForUpi: boolean
    requireReversalReason: boolean
    lockClosedDays: boolean
    defaultFollowUpDays: number
    openingCashDefault: number
  }
  automationPreferences: {
    whatsappOnApplicationCreated: boolean
    whatsappOnReadyForDelivery: boolean
    whatsappOnDueReminder: boolean
    emailDailyClosingSummary: boolean
    emailHighValueReversalAlert: boolean
  }
}

export interface ERPState {
  employees: Employee[]
  customers: Customer[]
  documents: VaultDocument[]
  services: ServiceItem[]
  applications: Application[]
  payments: PaymentRecord[]
  cashBook: CashBookEntry[]
  expenses: ExpenseRecord[]
  upiSettlements: UpiSettlementRow[]
  dailyClosings: DailyClosingRecord[]
  notifications: NotificationItem[]
  auditLogs: AuditLog[]
  settings: CenterSettings
  activeEmployeeId: string
}

export interface IntegrationContract {
  id: string
  name: string
  phase: 'Phase 2' | 'Phase 3'
  category: 'Database' | 'Auth' | 'Storage' | 'Automation' | 'Messaging' | 'Email'
  status: 'Planned — Not Connected'
  description: string
  envPlaceholders: string[]
  plannedCapabilities: string[]
}
