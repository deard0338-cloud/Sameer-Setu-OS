import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createSeedState } from '../data/seed'
import { addDaysISO, makeId, nextSequentialCode, todayISO } from '../lib/format'
import { isValidPositiveAmount, isValidUtrReference, normalizeUtr, roundCurrency } from '../lib/validation'
import { buildPlannedStoragePath, localSessionStorageProvider } from '../services/documentStorage'
import { allocatePaymentSplit, calcApplicationFinancials, calcDayCashSummary } from '../services/erpCalculations'
import { buildWhatsAppReminderPreview, queueIntegrationEvent } from '../services/integrationHooks'
import { localStorageAdapter } from '../services/storageAdapter'
import type {
  Application,
  ApplicationStatus,
  AuditAction,
  AuditLog,
  CashBookEntry,
  CashEntryType,
  CenterSettings,
  Customer,
  DailyClosingRecord,
  DocumentStatus,
  DocumentType,
  ERPState,
  Employee,
  ExpenseCategory,
  ExpenseRecord,
  NotificationItem,
  PaymentMode,
  PaymentRecord,
  ServiceItem,
  UpiSettlementRow,
  VaultDocument,
} from '../types/erp'

export interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'info' | 'warning'
  title: string
  description?: string
}

interface NewApplicationInput {
  customerId: string
  serviceId: string
  assignedTo: string
  govtFee: number
  serviceCharge: number
  discount: number
  feeOverrideReason?: string
  govtAckNumber?: string
  followUpDate: string
  expectedDeliveryDate: string
  priority: 'Normal' | 'Urgent'
  docsChecklist: { docType: DocumentType; received: boolean }[]
  initialNote?: string
  initialPayments?: {
    amount: number
    mode: PaymentMode
    utrReference?: string
    upiSenderName?: string
    remarks?: string
  }[]
}

interface RecordPaymentInput {
  applicationId: string
  amount: number
  mode: PaymentMode
  utrReference?: string
  upiSenderName?: string
  remarks?: string
  paidAt?: string
}

interface ERPContextValue {
  state: ERPState
  activeEmployee: Employee
  toasts: ToastMessage[]
  dismissToast: (id: string) => void
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void
  setActiveEmployeeId: (id: string) => void

  // Customers
  addCustomer: (data: Omit<Customer, 'id' | 'customerCode' | 'createdAt' | 'updatedAt'>) => Customer
  updateCustomer: (id: string, data: Partial<Customer>) => void

  // Documents
  localPreviewUrls: Record<string, string>
  uploadDocument: (data: {
    customerId: string
    linkedApplicationIds?: string[]
    docType: DocumentType
    fileName: string
    fileSizeKB: number
    mimeType: string
    expiryDate?: string
    remarks?: string
    localFile?: File
  }) => VaultDocument
  updateDocumentStatus: (id: string, status: DocumentStatus, remarks?: string) => void
  updateDocumentLinks: (id: string, applicationIds: string[]) => void
  revokeDocumentPreview: (id: string) => void

  // Services
  addService: (data: Omit<ServiceItem, 'id'>) => ServiceItem
  updateService: (id: string, data: Partial<ServiceItem>) => void
  toggleServiceActive: (id: string) => void

  // Applications
  createApplication: (input: NewApplicationInput) => { application: Application; createdPayments: PaymentRecord[] }
  updateApplicationStatus: (id: string, status: ApplicationStatus, note?: string, govtAckNumber?: string) => void
  updateApplicationFollowUp: (id: string, followUpDate: string, assignedTo?: string) => void
  addApplicationNote: (id: string, text: string) => void
  toggleApplicationDocCheck: (appId: string, docType: DocumentType) => void

  // Payments & Non-Destructive Corrections
  recordPayment: (input: RecordPaymentInput) => PaymentRecord | null
  reversePayment: (paymentId: string, reason: string, refundMode?: PaymentMode) => PaymentRecord | null
  createPaymentAdjustment: (input: {
    linkedPaymentId: string
    amount: number // positive for extra collection, negative for refund/adjustment
    mode: PaymentMode
    utrReference?: string
    reason: string
  }) => PaymentRecord | null

  // Cash Book
  addManualCashEntry: (input: {
    date: string
    type: Extract<CashEntryType, 'Opening Float' | 'Bank Deposit' | 'Owner Withdrawal' | 'Adjustment'>
    direction: 'in' | 'out'
    amount: number
    referenceNo: string
    description: string
  }) => CashBookEntry

  // UPI Reconciliation
  matchUpiEntry: (settlementId: string, paymentId: string) => { ok: boolean; error?: string }
  flagUpiDispute: (settlementId: string, note: string) => void
  importUpiSettlements: (
    rows: Omit<UpiSettlementRow, 'id' | 'status'>[],
  ) => { imported: number; skippedDuplicates: number; skippedInvalid: number }
  flagPaymentDispute: (paymentId: string, note: string) => void

  // Expenses
  addExpense: (input: {
    date: string
    category: ExpenseCategory
    description: string
    vendor: string
    amount: number
    mode: PaymentMode | 'Bank Transfer'
    referenceNo?: string
  }) => ExpenseRecord
  reverseExpense: (expenseId: string, reason: string) => ExpenseRecord | null

  // Daily Closing
  closeDay: (input: {
    date: string
    denominations: Record<string, number>
    actualCash: number
    remarks?: string
  }) => { ok: boolean; error?: string; record?: DailyClosingRecord }
  reopenDay: (date: string, reason: string) => { ok: boolean; error?: string }

  // Employees
  addEmployee: (data: Omit<Employee, 'id' | 'code'>) => Employee
  updateEmployee: (id: string, data: Partial<Employee>) => void

  // Notifications & Reminders
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  prepareDueReminder: (appId: string, channel: 'WhatsApp' | 'Email') => string

  // Settings & Data Management
  updateSettings: (next: CenterSettings) => void
  resetDemoData: () => void
}

const ERPContext = createContext<ERPContextValue | null>(null)

function buildAudit(
  actor: Employee,
  action: AuditAction,
  entityType: AuditLog['entityType'],
  entityId: string,
  summary: string,
  before?: Record<string, unknown>,
  after?: Record<string, unknown>,
): AuditLog {
  return {
    id: makeId('AUD'),
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.fullName,
    action,
    entityType,
    entityId,
    summary,
    before,
    after,
  }
}

export function ERPProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ERPState>(() => localStorageAdapter.load() ?? createSeedState())
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  // Ephemeral local object URLs (never saved to localStorage; properly revoked on cleanup)
  const [localPreviewUrls, setLocalPreviewUrls] = useState<Record<string, string>>({})
  const previewUrlsRef = useRef<Record<string, string>>({})

  useEffect(() => {
    previewUrlsRef.current = localPreviewUrls
  }, [localPreviewUrls])

  useEffect(() => {
    return () => {
      for (const url of Object.values(previewUrlsRef.current)) {
        localSessionStorageProvider.revokePreviewUrl(url)
      }
    }
  }, [])

  useEffect(() => {
    localStorageAdapter.save(state)
  }, [state])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = makeId('TST')
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4200)
  }, [])

  const activeEmployee = useMemo(
    () => state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0],
    [state.employees, state.activeEmployeeId],
  )

  const setActiveEmployeeId = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, activeEmployeeId: id }))
      const emp = state.employees.find((e) => e.id === id)
      if (emp) pushToast({ type: 'info', title: `Switched view to ${emp.fullName}`, description: `Role: ${emp.role}` })
    },
    [state.employees, pushToast],
  )

  const addCustomer = useCallback(
    (data: Omit<Customer, 'id' | 'customerCode' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString()
      const customer: Customer = {
        ...data,
        id: makeId('cust'),
        customerCode: nextSequentialCode('CUST', state.customers.map((c) => c.customerCode), 4),
        createdAt: now,
        updatedAt: now,
      }
      setState((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        return {
          ...prev,
          customers: [customer, ...prev.customers],
          auditLogs: [
            buildAudit(actor, 'CREATE', 'Customer', customer.customerCode, `Added customer ${customer.fullName} (${customer.mobile}).`, undefined, {
              fullName: customer.fullName,
              mobile: customer.mobile,
              category: customer.category,
            }),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Customer added', description: `${customer.fullName} (${customer.customerCode})` })
      return customer
    },
    [state.customers, pushToast],
  )

  const updateCustomer = useCallback(
    (id: string, data: Partial<Customer>) => {
      setState((prev) => {
        const existing = prev.customers.find((c) => c.id === id)
        if (!existing) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        const updated = { ...existing, ...data, updatedAt: new Date().toISOString() }
        return {
          ...prev,
          customers: prev.customers.map((c) => (c.id === id ? updated : c)),
          auditLogs: [
            buildAudit(actor, 'UPDATE', 'Customer', existing.customerCode, `Updated customer profile for ${updated.fullName}.`, {
              mobile: existing.mobile,
              kycStatus: existing.kycStatus,
            }, {
              mobile: updated.mobile,
              kycStatus: updated.kycStatus,
            }),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Customer updated' })
    },
    [pushToast],
  )

  const uploadDocument = useCallback(
    (data: {
      customerId: string
      linkedApplicationIds?: string[]
      docType: DocumentType
      fileName: string
      fileSizeKB: number
      mimeType: string
      expiryDate?: string
      remarks?: string
      localFile?: File
    }) => {
      const now = new Date().toISOString()
      const storagePath = buildPlannedStoragePath(data.customerId, data.docType, data.fileName)
      const doc: VaultDocument = {
        id: makeId('doc'),
        customerId: data.customerId,
        linkedApplicationIds: data.linkedApplicationIds ?? [],
        docType: data.docType,
        fileName: data.fileName,
        fileSizeKB: data.fileSizeKB,
        mimeType: data.mimeType,
        status: 'Pending Verification',
        uploadState: data.localFile ? 'local-session-only' : 'metadata-only',
        expiryDate: data.expiryDate || undefined,
        storagePath,
        uploadedBy: state.activeEmployeeId,
        uploadedAt: now,
        remarks: data.remarks,
      }
      if (data.localFile) {
        const objectUrl = localSessionStorageProvider.createLocalPreviewUrl(data.localFile)
        setLocalPreviewUrls((prev) => ({ ...prev, [doc.id]: objectUrl }))
      }
      setState((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        const cust = prev.customers.find((c) => c.id === data.customerId)
        return {
          ...prev,
          documents: [doc, ...prev.documents],
          auditLogs: [
            buildAudit(
              actor,
              'DOC_UPLOADED',
              'Document',
              doc.id,
              `Added ${doc.docType} (${doc.fileName}) locally for ${cust?.fullName ?? data.customerId}. Not permanently uploaded yet (Phase 2 Supabase Private Storage pending).`,
              undefined,
              { storagePath: doc.storagePath, fileSizeKB: doc.fileSizeKB, uploadState: doc.uploadState },
            ),
            ...prev.auditLogs,
          ],
        }
      })
      queueIntegrationEvent('document.uploaded', ['n8n'], { docId: doc.id, customerId: doc.customerId, storagePath })
      pushToast({
        type: 'info',
        title: 'Document staged locally (not permanently stored)',
        description: `${doc.docType} • Preview available this session only. Permanent upload starts in Phase 2.`,
      })
      return doc
    },
    [state.activeEmployeeId, pushToast],
  )

  const updateDocumentLinks = useCallback(
    (id: string, applicationIds: string[]) => {
      setState((prev) => {
        const existing = prev.documents.find((d) => d.id === id)
        if (!existing) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        return {
          ...prev,
          documents: prev.documents.map((d) =>
            d.id === id ? { ...d, linkedApplicationIds: applicationIds } : d,
          ),
          auditLogs: [
            buildAudit(
              actor,
              'UPDATE',
              'Document',
              existing.id,
              `Updated linked applications (${applicationIds.length}) for ${existing.docType} (${existing.fileName}).`,
              { linkedApplicationIds: existing.linkedApplicationIds ?? [] },
              { linkedApplicationIds: applicationIds },
            ),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Document application links updated' })
    },
    [pushToast],
  )

  const revokeDocumentPreview = useCallback((id: string) => {
    setLocalPreviewUrls((prev) => {
      const url = prev[id]
      if (!url) return prev
      localSessionStorageProvider.revokePreviewUrl(url)
      const next = { ...prev }
      delete next[id]
      return next
    })
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === id ? { ...d, uploadState: 'metadata-only' } : d,
      ),
    }))
  }, [])

  const updateDocumentStatus = useCallback(
    (id: string, status: DocumentStatus, remarks?: string) => {
      setState((prev) => {
        const existing = prev.documents.find((d) => d.id === id)
        if (!existing) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        const updated: VaultDocument = {
          ...existing,
          status,
          verifiedBy: status === 'Verified' ? actor.id : existing.verifiedBy,
          remarks: remarks !== undefined ? remarks : existing.remarks,
        }
        return {
          ...prev,
          documents: prev.documents.map((d) => (d.id === id ? updated : d)),
          auditLogs: [
            buildAudit(
              actor,
              'DOC_VERIFIED',
              'Document',
              existing.id,
              `Marked ${existing.docType} (${existing.fileName}) as ${status}.`,
              { status: existing.status },
              { status, remarks },
            ),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: `Document marked ${status}` })
    },
    [pushToast],
  )

  const addService = useCallback(
    (data: Omit<ServiceItem, 'id'>) => {
      const svc: ServiceItem = { ...data, id: makeId('svc') }
      setState((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        return {
          ...prev,
          services: [...prev.services, svc],
          auditLogs: [
            buildAudit(actor, 'CREATE', 'Service', svc.code, `Added service ${svc.name} (Govt ₹${svc.govtFee} + Service ₹${svc.serviceCharge}).`),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Service created', description: svc.name })
      return svc
    },
    [pushToast],
  )

  const updateService = useCallback(
    (id: string, data: Partial<ServiceItem>) => {
      setState((prev) => {
        const existing = prev.services.find((s) => s.id === id)
        if (!existing) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        const updated = { ...existing, ...data }
        return {
          ...prev,
          services: prev.services.map((s) => (s.id === id ? updated : s)),
          auditLogs: [
            buildAudit(
              actor,
              'UPDATE',
              'Service',
              existing.code,
              `Updated service ${updated.name}.`,
              { govtFee: existing.govtFee, serviceCharge: existing.serviceCharge, active: existing.active },
              { govtFee: updated.govtFee, serviceCharge: updated.serviceCharge, active: updated.active },
            ),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Service updated' })
    },
    [pushToast],
  )

  const toggleServiceActive = useCallback(
    (id: string) => {
      setState((prev) => {
        const existing = prev.services.find((s) => s.id === id)
        if (!existing) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        const nextActive = !existing.active
        return {
          ...prev,
          services: prev.services.map((s) => (s.id === id ? { ...s, active: nextActive } : s)),
          auditLogs: [
            buildAudit(actor, 'UPDATE', 'Service', existing.code, `${nextActive ? 'Activated' : 'Deactivated'} service ${existing.name}.`, { active: existing.active }, { active: nextActive }),
            ...prev.auditLogs,
          ],
        }
      })
    },
    [],
  )

  const createApplication = useCallback(
    (input: NewApplicationInput) => {
      const now = new Date().toISOString()
      const today = todayISO()
      const svc = state.services.find((s) => s.id === input.serviceId)
      const cust = state.customers.find((c) => c.id === input.customerId)
      const appNumber = nextSequentialCode(
        state.settings.appPrefix || 'SETU-2026',
        state.applications.map((a) => a.appNumber),
        4,
      )
      const totalFee = Math.max(0, input.govtFee + input.serviceCharge - input.discount)
      const actor = state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0]

      const application: Application = {
        id: makeId('app'),
        appNumber,
        customerId: input.customerId,
        serviceId: input.serviceId,
        status: input.docsChecklist.every((d) => d.received) ? 'Submitted' : 'Docs Pending',
        assignedTo: input.assignedTo,
        govtFee: input.govtFee,
        serviceCharge: input.serviceCharge,
        discount: input.discount,
        totalFee,
        feeOverrideReason: input.feeOverrideReason,
        govtAckNumber: input.govtAckNumber || undefined,
        portalName: svc?.portalName ?? 'Citizen Portal',
        submittedDate: today,
        followUpDate: input.followUpDate || addDaysISO(today, state.settings.rules.defaultFollowUpDays),
        expectedDeliveryDate: input.expectedDeliveryDate || addDaysISO(today, svc?.turnaroundDays ?? 7),
        priority: input.priority,
        docsChecklist: input.docsChecklist,
        notes: input.initialNote?.trim()
          ? [{ id: makeId('note'), text: input.initialNote.trim(), authorId: actor.id, authorName: actor.fullName, createdAt: now }]
          : [],
        createdBy: actor.id,
        createdAt: now,
        updatedAt: now,
      }

      const createdPayments: PaymentRecord[] = []
      const newCashEntries: CashBookEntry[] = []
      const runningReceiptCodes = state.payments
        .filter((p) => p.entryType === 'Payment')
        .map((p) => p.receiptNumber)

      if (input.initialPayments?.length) {
        let localPaymentsSoFar: PaymentRecord[] = []
        for (const p of input.initialPayments) {
          if (p.amount <= 0) continue
          const receiptNumber = nextSequentialCode(state.settings.receiptPrefix || 'RCP-2026', runningReceiptCodes, 4)
          runningReceiptCodes.push(receiptNumber)
          const split = allocatePaymentSplit(application, localPaymentsSoFar, p.amount)
          const payRec: PaymentRecord = {
            id: makeId('pay'),
            receiptNumber,
            applicationId: application.id,
            customerId: application.customerId,
            entryType: 'Payment',
            amount: p.amount,
            govtFeePortion: split.govtFeePortion,
            serviceChargePortion: split.serviceChargePortion,
            mode: p.mode,
            utrReference: p.mode === 'Cash' ? undefined : p.utrReference,
            upiSenderName: p.mode === 'Cash' ? undefined : p.upiSenderName,
            reconciliationStatus: p.mode === 'Cash' ? 'Not Applicable' : 'Unmatched',
            remarks: p.remarks,
            collectedBy: actor.id,
            paidAt: now,
          }
          createdPayments.push(payRec)
          localPaymentsSoFar = [...localPaymentsSoFar, payRec]

          if (p.mode === 'Cash') {
            newCashEntries.push({
              id: makeId('cb'),
              date: today,
              timestamp: now,
              type: 'Customer Receipt',
              referenceNo: receiptNumber,
              description: `${cust?.fullName ?? 'Customer'} — ${svc?.name ?? 'Service'} (${appNumber})`,
              cashIn: p.amount,
              cashOut: 0,
              linkedPaymentId: payRec.id,
              recordedBy: actor.id,
            })
          }
        }
      }

      setState((prev) => ({
        ...prev,
        applications: [application, ...prev.applications],
        payments: [...createdPayments.reverse(), ...prev.payments],
        cashBook: [...prev.cashBook, ...newCashEntries],
        auditLogs: [
          buildAudit(
            actor,
            'CREATE',
            'Application',
            appNumber,
            `Created ${appNumber} for ${cust?.fullName ?? 'Customer'} — ${svc?.name ?? 'Service'} (Total ₹${totalFee}${createdPayments.length ? `, collected ₹${createdPayments.reduce((s, x) => s + x.amount, 0)}` : ''}).`,
            undefined,
            { govtFee: input.govtFee, serviceCharge: input.serviceCharge, discount: input.discount, totalFee, payments: createdPayments.length },
          ),
          ...prev.auditLogs,
        ],
      }))

      queueIntegrationEvent('application.created', ['n8n', 'whatsapp'], {
        appNumber,
        customerName: cust?.fullName,
        mobile: cust?.mobile,
        serviceName: svc?.name,
        totalFee,
      })
      pushToast({
        type: 'success',
        title: `Application ${appNumber} created`,
        description: createdPayments.length
          ? `${createdPayments.length} payment receipt(s) recorded.`
          : 'No advance payment recorded yet.',
      })
      return { application, createdPayments }
    },
    [state, pushToast],
  )

  const updateApplicationStatus = useCallback(
    (id: string, status: ApplicationStatus, note?: string, govtAckNumber?: string) => {
      setState((prev) => {
        const existing = prev.applications.find((a) => a.id === id)
        if (!existing) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        const now = new Date().toISOString()
        const notes = note?.trim()
          ? [
              ...existing.notes,
              { id: makeId('note'), text: note.trim(), authorId: actor.id, authorName: actor.fullName, createdAt: now },
            ]
          : existing.notes
        const updated: Application = {
          ...existing,
          status,
          govtAckNumber: govtAckNumber !== undefined ? govtAckNumber : existing.govtAckNumber,
          deliveredDate: status === 'Delivered' ? todayISO() : existing.deliveredDate,
          notes,
          updatedAt: now,
        }
        return {
          ...prev,
          applications: prev.applications.map((a) => (a.id === id ? updated : a)),
          auditLogs: [
            buildAudit(
              actor,
              'STATUS_CHANGE',
              'Application',
              existing.appNumber,
              `Changed ${existing.appNumber} status from ${existing.status} to ${status}.`,
              { status: existing.status },
              { status, govtAckNumber: updated.govtAckNumber },
            ),
            ...prev.auditLogs,
          ],
        }
      })
      queueIntegrationEvent('application.status_changed', ['n8n', 'whatsapp'], { applicationId: id, status })
      pushToast({ type: 'success', title: `Status updated to ${status}` })
    },
    [pushToast],
  )

  const updateApplicationFollowUp = useCallback(
    (id: string, followUpDate: string, assignedTo?: string) => {
      setState((prev) => {
        const existing = prev.applications.find((a) => a.id === id)
        if (!existing) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        return {
          ...prev,
          applications: prev.applications.map((a) =>
            a.id === id
              ? { ...a, followUpDate, assignedTo: assignedTo ?? a.assignedTo, updatedAt: new Date().toISOString() }
              : a,
          ),
          auditLogs: [
            buildAudit(
              actor,
              'UPDATE',
              'Application',
              existing.appNumber,
              `Updated follow-up date to ${followUpDate}.`,
              { followUpDate: existing.followUpDate, assignedTo: existing.assignedTo },
              { followUpDate, assignedTo: assignedTo ?? existing.assignedTo },
            ),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Follow-up schedule updated' })
    },
    [pushToast],
  )

  const addApplicationNote = useCallback((id: string, text: string) => {
    if (!text.trim()) return
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
      return {
        ...prev,
        applications: prev.applications.map((a) =>
          a.id === id
            ? {
                ...a,
                notes: [
                  ...a.notes,
                  { id: makeId('note'), text: text.trim(), authorId: actor.id, authorName: actor.fullName, createdAt: new Date().toISOString() },
                ],
                updatedAt: new Date().toISOString(),
              }
            : a,
        ),
      }
    })
  }, [])

  const toggleApplicationDocCheck = useCallback((appId: string, docType: DocumentType) => {
    setState((prev) => ({
      ...prev,
      applications: prev.applications.map((a) =>
        a.id === appId
          ? {
              ...a,
              docsChecklist: a.docsChecklist.map((d) =>
                d.docType === docType ? { ...d, received: !d.received } : d,
              ),
              updatedAt: new Date().toISOString(),
            }
          : a,
      ),
    }))
  }, [])

  const recordPayment = useCallback(
    (input: RecordPaymentInput): PaymentRecord | null => {
      const app = state.applications.find((a) => a.id === input.applicationId)
      if (!app) {
        pushToast({ type: 'error', title: 'Invalid application selected' })
        return null
      }
      if (!isValidPositiveAmount(input.amount)) {
        pushToast({ type: 'error', title: 'Invalid payment amount', description: 'Amount must be greater than ₹0.' })
        return null
      }
      const fin = calcApplicationFinancials(app, state.payments)
      const cleanAmount = roundCurrency(input.amount)
      if (cleanAmount > fin.pendingDue + 0.009) {
        pushToast({
          type: 'error',
          title: 'Overpayment blocked',
          description: `Amount ₹${cleanAmount} exceeds pending due of ₹${fin.pendingDue}.`,
        })
        return null
      }
      const cleanUtr = input.mode === 'Cash' ? undefined : input.utrReference ? normalizeUtr(input.utrReference) : undefined
      if (input.mode !== 'Cash' && state.settings.rules.requireUtrForUpi && (!cleanUtr || !isValidUtrReference(cleanUtr))) {
        pushToast({ type: 'error', title: 'Invalid UTR reference', description: 'Enter a valid 6–22 character alphanumeric UTR.' })
        return null
      }
      const cust = state.customers.find((c) => c.id === app.customerId)
      const svc = state.services.find((s) => s.id === app.serviceId)
      const actor = state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0]
      const now = input.paidAt ?? new Date().toISOString()
      const dateStr = now.slice(0, 10)
      const receiptNumber = nextSequentialCode(
        state.settings.receiptPrefix || 'RCP-2026',
        state.payments.filter((p) => p.entryType === 'Payment').map((p) => p.receiptNumber),
        4,
      )
      const split = allocatePaymentSplit(app, state.payments, cleanAmount)
      const payment: PaymentRecord = {
        id: makeId('pay'),
        receiptNumber,
        applicationId: app.id,
        customerId: app.customerId,
        entryType: 'Payment',
        amount: cleanAmount,
        govtFeePortion: split.govtFeePortion,
        serviceChargePortion: split.serviceChargePortion,
        mode: input.mode,
        utrReference: cleanUtr,
        upiSenderName: input.mode === 'Cash' ? undefined : input.upiSenderName,
        reconciliationStatus: input.mode === 'Cash' ? 'Not Applicable' : 'Unmatched',
        remarks: input.remarks,
        collectedBy: actor.id,
        paidAt: now,
      }

      setState((prev) => ({
        ...prev,
        payments: [payment, ...prev.payments],
        cashBook:
          input.mode === 'Cash'
            ? [
                ...prev.cashBook,
                {
                  id: makeId('cb'),
                  date: dateStr,
                  timestamp: now,
                  type: 'Customer Receipt',
                  referenceNo: receiptNumber,
                  description: `${cust?.fullName ?? 'Customer'} — ${svc?.name ?? 'Service'} (${app.appNumber})`,
                  cashIn: cleanAmount,
                  cashOut: 0,
                  linkedPaymentId: payment.id,
                  recordedBy: actor.id,
                },
              ]
            : prev.cashBook,
        auditLogs: [
          buildAudit(
            actor,
            'PAYMENT_RECORDED',
            'Payment',
            receiptNumber,
            `Recorded ${input.mode} payment ₹${cleanAmount} for ${app.appNumber} (${cust?.fullName ?? 'Customer'}). Split: Govt ₹${split.govtFeePortion}, Service ₹${split.serviceChargePortion}.`,
            undefined,
            { amount: cleanAmount, mode: input.mode, utrReference: cleanUtr },
          ),
          ...prev.auditLogs,
        ],
      }))

      queueIntegrationEvent('payment.recorded', ['n8n', 'whatsapp'], {
        receiptNumber,
        appNumber: app.appNumber,
        amount: cleanAmount,
        mode: input.mode,
      })
      pushToast({ type: 'success', title: `Receipt ${receiptNumber} recorded`, description: `₹${cleanAmount} via ${input.mode}` })
      return payment
    },
    [state, pushToast],
  )

  const reversePayment = useCallback(
    (paymentId: string, reason: string, refundMode?: PaymentMode) => {
      const original = state.payments.find((p) => p.id === paymentId)
      if (!original || original.isReversed || original.entryType !== 'Payment') {
        pushToast({ type: 'error', title: 'Cannot reverse this transaction', description: 'Only unreversed Payment receipts can be reversed.' })
        return null
      }
      if (!reason.trim() || reason.trim().length < 5) {
        pushToast({ type: 'error', title: 'Reversal reason required', description: 'Provide at least 5 characters for audit trail.' })
        return null
      }
      const actor = state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0]
      const now = new Date().toISOString()
      const dateStr = now.slice(0, 10)
      const modeUsed = refundMode ?? original.mode
      const revNumber = nextSequentialCode(
        'REV-2026',
        state.payments.filter((p) => p.entryType === 'Reversal').map((p) => p.receiptNumber),
        4,
      )
      const reversal: PaymentRecord = {
        id: makeId('rev'),
        receiptNumber: revNumber,
        applicationId: original.applicationId,
        customerId: original.customerId,
        entryType: 'Reversal',
        amount: -roundCurrency(Math.abs(original.amount)),
        govtFeePortion: -roundCurrency(Math.abs(original.govtFeePortion)),
        serviceChargePortion: -roundCurrency(Math.abs(original.serviceChargePortion)),
        mode: modeUsed,
        reconciliationStatus: modeUsed === 'Cash' ? 'Not Applicable' : 'Unmatched',
        linkedPaymentId: original.id,
        reversalReason: reason.trim(),
        remarks: `Reversal of ${original.receiptNumber}`,
        collectedBy: actor.id,
        paidAt: now,
      }

      const cust = state.customers.find((c) => c.id === original.customerId)
      setState((prev) => ({
        ...prev,
        payments: [
          reversal,
          ...prev.payments.map((p) =>
            p.id === original.id ? { ...p, isReversed: true, reversalReason: reason.trim() } : p,
          ),
        ],
        cashBook:
          modeUsed === 'Cash'
            ? [
                ...prev.cashBook,
                {
                  id: makeId('cb'),
                  date: dateStr,
                  timestamp: now,
                  type: 'Reversal Refund',
                  referenceNo: revNumber,
                  description: `Refund to ${cust?.fullName ?? 'Customer'} (reversal of ${original.receiptNumber}): ${reason.trim()}`,
                  cashIn: 0,
                  cashOut: roundCurrency(Math.abs(original.amount)),
                  linkedPaymentId: reversal.id,
                  recordedBy: actor.id,
                  isAdjustment: true,
                },
              ]
            : prev.cashBook,
        auditLogs: [
          buildAudit(
            actor,
            'REVERSAL_CREATED',
            'Payment',
            revNumber,
            `Reversed ${original.receiptNumber} via ${revNumber} (-₹${Math.abs(original.amount)}). Reason: ${reason.trim()}`,
            { receiptNumber: original.receiptNumber, amount: original.amount, isReversed: false },
            { reversalNo: revNumber, refundAmount: reversal.amount, mode: modeUsed, reason: reason.trim() },
          ),
          ...prev.auditLogs,
        ],
      }))

      queueIntegrationEvent('payment.reversed', ['n8n', 'email'], {
        originalReceipt: original.receiptNumber,
        reversalNo: revNumber,
        amount: reversal.amount,
        reason: reason.trim(),
      })
      pushToast({ type: 'warning', title: `Reversal ${revNumber} posted`, description: `Original ${original.receiptNumber} preserved in audit ledger.` })
      return reversal
    },
    [state, pushToast],
  )

  const createPaymentAdjustment = useCallback(
    (input: {
      linkedPaymentId: string
      amount: number
      mode: PaymentMode
      utrReference?: string
      reason: string
    }) => {
      const original = state.payments.find((p) => p.id === input.linkedPaymentId)
      if (!original || original.isReversed || original.entryType !== 'Payment') {
        pushToast({ type: 'error', title: 'Adjustment blocked', description: 'Cannot adjust a reversed or non-payment record.' })
        return null
      }
      if (!Number.isFinite(input.amount) || input.amount === 0) {
        pushToast({ type: 'error', title: 'Invalid adjustment amount' })
        return null
      }
      const cleanAmt = roundCurrency(input.amount)
      const app = state.applications.find((a) => a.id === original.applicationId)
      if (app && cleanAmt < 0) {
        const fin = calcApplicationFinancials(app, state.payments)
        if (Math.abs(cleanAmt) > fin.totalPaid + 0.009) {
          pushToast({
            type: 'error',
            title: 'Refund exceeds net paid',
            description: `Cannot deduct ₹${Math.abs(cleanAmt)}; only ₹${fin.totalPaid} paid on ${app.appNumber}.`,
          })
          return null
        }
      }
      const cleanUtr = input.mode === 'Cash' ? undefined : input.utrReference ? normalizeUtr(input.utrReference) : undefined
      if (input.mode !== 'Cash' && state.settings.rules.requireUtrForUpi && (!cleanUtr || !isValidUtrReference(cleanUtr))) {
        pushToast({ type: 'error', title: 'Invalid UTR reference', description: 'Enter a valid 6–22 character alphanumeric UTR.' })
        return null
      }
      const actor = state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0]
      const now = new Date().toISOString()
      const dateStr = now.slice(0, 10)
      const adjNumber = nextSequentialCode(
        'ADJ-2026',
        state.payments.filter((p) => p.entryType === 'Adjustment').map((p) => p.receiptNumber),
        4,
      )
      const adjustment: PaymentRecord = {
        id: makeId('adj'),
        receiptNumber: adjNumber,
        applicationId: original.applicationId,
        customerId: original.customerId,
        entryType: 'Adjustment',
        amount: cleanAmt,
        govtFeePortion: 0,
        serviceChargePortion: cleanAmt,
        mode: input.mode,
        utrReference: cleanUtr,
        reconciliationStatus: input.mode === 'Cash' ? 'Not Applicable' : 'Unmatched',
        linkedPaymentId: original.id,
        reversalReason: input.reason.trim(),
        remarks: `Adjustment linked to ${original.receiptNumber}`,
        collectedBy: actor.id,
        paidAt: now,
      }
      setState((prev) => ({
        ...prev,
        payments: [adjustment, ...prev.payments],
        cashBook:
          input.mode === 'Cash'
            ? [
                ...prev.cashBook,
                {
                  id: makeId('cb'),
                  date: dateStr,
                  timestamp: now,
                  type: 'Adjustment',
                  referenceNo: adjNumber,
                  description: `Adjustment for ${original.receiptNumber}: ${input.reason.trim()}`,
                  cashIn: cleanAmt > 0 ? cleanAmt : 0,
                  cashOut: cleanAmt < 0 ? Math.abs(cleanAmt) : 0,
                  linkedPaymentId: adjustment.id,
                  recordedBy: actor.id,
                  isAdjustment: true,
                },
              ]
            : prev.cashBook,
        auditLogs: [
          buildAudit(
            actor,
            'ADJUSTMENT_CREATED',
            'Payment',
            adjNumber,
            `Posted adjustment ${adjNumber} (${cleanAmt >= 0 ? '+' : ''}₹${cleanAmt}) linked to ${original.receiptNumber}. Reason: ${input.reason.trim()}`,
            { linkedReceipt: original.receiptNumber },
            { adjustmentNo: adjNumber, amount: cleanAmt, mode: input.mode, reason: input.reason.trim() },
          ),
          ...prev.auditLogs,
        ],
      }))
      pushToast({ type: 'success', title: `Adjustment ${adjNumber} posted` })
      return adjustment
    },
    [state, pushToast],
  )

  const addManualCashEntry = useCallback(
    (input: {
      date: string
      type: Extract<CashEntryType, 'Opening Float' | 'Bank Deposit' | 'Owner Withdrawal' | 'Adjustment'>
      direction: 'in' | 'out'
      amount: number
      referenceNo: string
      description: string
    }) => {
      const actor = state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0]
      const entry: CashBookEntry = {
        id: makeId('cb'),
        date: input.date,
        timestamp: `${input.date}T${new Date().toTimeString().slice(0, 8)}`,
        type: input.type,
        referenceNo: input.referenceNo,
        description: input.description,
        cashIn: input.direction === 'in' ? input.amount : 0,
        cashOut: input.direction === 'out' ? input.amount : 0,
        recordedBy: actor.id,
        isAdjustment: input.type === 'Adjustment',
      }
      setState((prev) => ({
        ...prev,
        cashBook: [...prev.cashBook, entry],
        auditLogs: [
          buildAudit(
            actor,
            'CREATE',
            'CashBook',
            entry.referenceNo,
            `Added cash book ${input.type} (${input.direction === 'in' ? '+' : '-'}₹${input.amount}): ${input.description}`,
          ),
          ...prev.auditLogs,
        ],
      }))
      pushToast({ type: 'success', title: `Cash Book entry posted`, description: `${input.type} • ₹${input.amount}` })
      return entry
    },
    [state, pushToast],
  )

  const matchUpiEntry = useCallback(
    (settlementId: string, paymentId: string): { ok: boolean; error?: string } => {
      const sRow = state.upiSettlements.find((r) => r.id === settlementId)
      const pRow = state.payments.find((p) => p.id === paymentId)
      if (!sRow || !pRow) return { ok: false, error: 'Settlement or payment record not found.' }
      if (sRow.status === 'Matched' || sRow.matchedPaymentId) {
        return { ok: false, error: `Settlement UTR ${sRow.utrReference} is already matched to a payment.` }
      }
      if (pRow.mode === 'Cash' || pRow.entryType === 'Reversal' || pRow.isReversed) {
        return { ok: false, error: 'Cannot match settlement to a Cash, reversed, or reversal entry.' }
      }
      const existingSettlementForPayment = state.upiSettlements.find(
        (r) => r.id !== settlementId && r.status === 'Matched' && r.matchedPaymentId === paymentId,
      )
      if (existingSettlementForPayment || pRow.reconciliationStatus === 'Matched') {
        return {
          ok: false,
          error: `Receipt ${pRow.receiptNumber} is already matched to another settlement (${existingSettlementForPayment?.utrReference ?? 'existing'}).`,
        }
      }
      if (sRow.app !== pRow.mode) {
        return {
          ok: false,
          error: `Payment mode mismatch: settlement is ${sRow.app}, receipt ${pRow.receiptNumber} is ${pRow.mode}.`,
        }
      }
      if (Math.abs(roundCurrency(sRow.amount) - roundCurrency(pRow.amount)) >= 0.01) {
        return {
          ok: false,
          error: `Amount mismatch: settlement is ₹${sRow.amount}, receipt ${pRow.receiptNumber} is ₹${pRow.amount}. Flag as Disputed instead of matching.`,
        }
      }
      if (!pRow.utrReference || !isValidUtrReference(pRow.utrReference)) {
        return {
          ok: false,
          error: `Receipt ${pRow.receiptNumber} is missing a valid UTR reference.`,
        }
      }
      if (normalizeUtr(sRow.utrReference) !== normalizeUtr(pRow.utrReference)) {
        return {
          ok: false,
          error: `UTR mismatch: settlement ${sRow.utrReference} ≠ receipt ${pRow.utrReference}.`,
        }
      }

      setState((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        const now = new Date().toISOString()
        return {
          ...prev,
          upiSettlements: prev.upiSettlements.map((r) =>
            r.id === settlementId ? { ...r, status: 'Matched', matchedPaymentId: paymentId, note: `Verified 1:1 match with ${pRow.receiptNumber}` } : r,
          ),
          payments: prev.payments.map((p) =>
            p.id === paymentId ? { ...p, reconciliationStatus: 'Matched', reconciledAt: now, reconciledBy: actor.id } : p,
          ),
          auditLogs: [
            buildAudit(
              actor,
              'RECONCILE_MATCH',
              'UPI',
              sRow.utrReference,
              `Verified exact match: ${sRow.app} ₹${sRow.amount} (${sRow.utrReference}) ↔ ${pRow.receiptNumber}.`,
              { status: sRow.status },
              { status: 'Matched', receiptNumber: pRow.receiptNumber, utrReference: sRow.utrReference, amount: sRow.amount },
            ),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Exact UPI match verified', description: `${sRow.utrReference} ↔ ${pRow.receiptNumber}` })
      return { ok: true }
    },
    [state, pushToast],
  )

  const flagUpiDispute = useCallback(
    (settlementId: string, note: string) => {
      setState((prev) => {
        const sRow = prev.upiSettlements.find((r) => r.id === settlementId)
        if (!sRow) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        return {
          ...prev,
          upiSettlements: prev.upiSettlements.map((r) =>
            r.id === settlementId ? { ...r, status: 'Disputed', note } : r,
          ),
          payments: sRow.matchedPaymentId
            ? prev.payments.map((p) => (p.id === sRow.matchedPaymentId ? { ...p, reconciliationStatus: 'Disputed' } : p))
            : prev.payments,
          auditLogs: [
            buildAudit(actor, 'RECONCILE_DISPUTE', 'UPI', sRow.utrReference, `Flagged discrepancy on UTR ${sRow.utrReference}: ${note}`),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'warning', title: 'UPI dispute flagged' })
    },
    [pushToast],
  )

  const importUpiSettlements = useCallback(
    (rows: Omit<UpiSettlementRow, 'id' | 'status'>[]) => {
      const existingUtrs = new Set(state.upiSettlements.map((u) => normalizeUtr(u.utrReference)))
      const seenInBatch = new Set<string>()
      const created: UpiSettlementRow[] = []
      let skippedDuplicates = 0
      let skippedInvalid = 0

      for (const r of rows) {
        const normUtr = normalizeUtr(r.utrReference)
        if (!isValidUtrReference(normUtr) || !isValidPositiveAmount(r.amount)) {
          skippedInvalid += 1
          continue
        }
        if (existingUtrs.has(normUtr) || seenInBatch.has(normUtr)) {
          skippedDuplicates += 1
          continue
        }
        seenInBatch.add(normUtr)
        created.push({
          ...r,
          utrReference: normUtr,
          amount: roundCurrency(r.amount),
          id: makeId('upi'),
          status: 'Unmatched',
        })
      }

      if (created.length > 0) {
        setState((prev) => ({
          ...prev,
          upiSettlements: [...created, ...prev.upiSettlements],
        }))
        pushToast({
          type: skippedDuplicates > 0 || skippedInvalid > 0 ? 'warning' : 'success',
          title: `Imported ${created.length} settlement row(s)`,
          description:
            skippedDuplicates > 0 || skippedInvalid > 0
              ? `Skipped ${skippedDuplicates} duplicate UTR(s) and ${skippedInvalid} invalid row(s).`
              : undefined,
        })
      } else {
        pushToast({
          type: 'error',
          title: 'No new rows imported',
          description: `${skippedDuplicates} duplicate UTR(s) and ${skippedInvalid} invalid row(s) blocked.`,
        })
      }
      return { imported: created.length, skippedDuplicates, skippedInvalid }
    },
    [state.upiSettlements, pushToast],
  )

  const flagPaymentDispute = useCallback(
    (paymentId: string, note: string) => {
      setState((prev) => {
        const pRow = prev.payments.find((p) => p.id === paymentId)
        if (!pRow) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        return {
          ...prev,
          payments: prev.payments.map((p) =>
            p.id === paymentId
              ? { ...p, reconciliationStatus: 'Disputed', remarks: note || p.remarks }
              : p,
          ),
          auditLogs: [
            buildAudit(actor, 'RECONCILE_DISPUTE', 'UPI', pRow.utrReference ?? pRow.receiptNumber, `Flagged ${pRow.receiptNumber} (${pRow.mode}) as Disputed. ${note}`),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'warning', title: 'Receipt flagged as Disputed' })
    },
    [pushToast],
  )

  const addExpense = useCallback(
    (input: {
      date: string
      category: ExpenseCategory
      description: string
      vendor: string
      amount: number
      mode: PaymentMode | 'Bank Transfer'
      referenceNo?: string
    }) => {
      const actor = state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0]
      const now = new Date().toISOString()
      const expenseNo = nextSequentialCode('EXP-2026', state.expenses.filter((e) => e.entryType === 'Expense').map((e) => e.expenseNo), 4)
      const exp: ExpenseRecord = {
        id: makeId('exp'),
        expenseNo,
        date: input.date,
        category: input.category,
        description: input.description,
        vendor: input.vendor,
        amount: input.amount,
        mode: input.mode,
        referenceNo: input.referenceNo || undefined,
        recordedBy: actor.id,
        entryType: 'Expense',
        createdAt: now,
      }
      setState((prev) => ({
        ...prev,
        expenses: [exp, ...prev.expenses],
        cashBook:
          input.mode === 'Cash'
            ? [
                ...prev.cashBook,
                {
                  id: makeId('cb'),
                  date: input.date,
                  timestamp: now,
                  type: 'Expense',
                  referenceNo: expenseNo,
                  description: `${input.category}: ${input.description}`,
                  cashIn: 0,
                  cashOut: input.amount,
                  linkedExpenseId: exp.id,
                  recordedBy: actor.id,
                },
              ]
            : prev.cashBook,
        auditLogs: [
          buildAudit(actor, 'CREATE', 'Expense', expenseNo, `Recorded expense ₹${input.amount} (${input.category}) via ${input.mode}.`),
          ...prev.auditLogs,
        ],
      }))
      pushToast({ type: 'success', title: `Expense ${expenseNo} recorded`, description: `₹${input.amount} • ${input.category}` })
      return exp
    },
    [state, pushToast],
  )

  const reverseExpense = useCallback(
    (expenseId: string, reason: string) => {
      const original = state.expenses.find((e) => e.id === expenseId)
      if (!original || original.isReversed || original.entryType === 'Reversal') return null
      const actor = state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0]
      const now = new Date().toISOString()
      const revNo = nextSequentialCode('EREV-2026', state.expenses.filter((e) => e.entryType === 'Reversal').map((e) => e.expenseNo), 4)
      const rev: ExpenseRecord = {
        ...original,
        id: makeId('erev'),
        expenseNo: revNo,
        amount: -Math.abs(original.amount),
        description: `Reversal of ${original.expenseNo}: ${reason}`,
        entryType: 'Reversal',
        linkedExpenseId: original.id,
        reversalReason: reason,
        isReversed: false,
        recordedBy: actor.id,
        createdAt: now,
      }
      setState((prev) => ({
        ...prev,
        expenses: [rev, ...prev.expenses.map((e) => (e.id === original.id ? { ...e, isReversed: true, reversalReason: reason } : e))],
        cashBook:
          original.mode === 'Cash'
            ? [
                ...prev.cashBook,
                {
                  id: makeId('cb'),
                  date: todayISO(),
                  timestamp: now,
                  type: 'Adjustment',
                  referenceNo: revNo,
                  description: `Expense reversal (${original.expenseNo}): ${reason}`,
                  cashIn: Math.abs(original.amount),
                  cashOut: 0,
                  linkedExpenseId: rev.id,
                  recordedBy: actor.id,
                  isAdjustment: true,
                },
              ]
            : prev.cashBook,
        auditLogs: [
          buildAudit(actor, 'REVERSAL_CREATED', 'Expense', revNo, `Reversed expense ${original.expenseNo} (-₹${Math.abs(original.amount)}). Reason: ${reason}`),
          ...prev.auditLogs,
        ],
      }))
      pushToast({ type: 'warning', title: `Expense reversal ${revNo} posted` })
      return rev
    },
    [state, pushToast],
  )

  const closeDay = useCallback(
    (input: { date: string; denominations: Record<string, number>; actualCash: number; remarks?: string }) => {
      const activeClosing = state.dailyClosings.find(
        (d) => d.date === input.date && (d.status === 'Closed' || d.status === 'Closed with Variance'),
      )
      if (activeClosing) {
        const error = `Day ${input.date} is already locked (Rev ${activeClosing.revision ?? 1}). Use the explicit "Reopen for Correction" workflow to post a new revision.`
        pushToast({ type: 'error', title: 'Duplicate closing blocked', description: error })
        return { ok: false, error }
      }
      const cashSummary = calcDayCashSummary(state, input.date)
      const dayPayments = state.payments.filter((p) => p.paidAt.slice(0, 10) === input.date)
      const variance = roundCurrency(input.actualCash - cashSummary.expectedCash)
      const actor = state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0]
      const priorRevisions = state.dailyClosings.filter((d) => d.date === input.date)
      const nextRevision = priorRevisions.reduce((m, d) => Math.max(m, d.revision ?? 1), 0) + 1

      const record: DailyClosingRecord = {
        id: makeId('dc'),
        date: input.date,
        revision: nextRevision,
        openingCash: cashSummary.openingCash,
        cashReceipts: cashSummary.cashReceipts,
        cashRefunds: cashSummary.cashRefunds,
        cashExpenses: cashSummary.cashExpenses,
        cashBankDeposits: cashSummary.cashBankDeposits,
        expectedCash: cashSummary.expectedCash,
        actualCash: roundCurrency(input.actualCash),
        variance,
        denominations: { ...input.denominations },
        upiTotals: {
          googlePay: dayPayments.filter((p) => p.mode === 'Google Pay').reduce((s, p) => s + p.amount, 0),
          phonePe: dayPayments.filter((p) => p.mode === 'PhonePe').reduce((s, p) => s + p.amount, 0),
          otherUpi: dayPayments.filter((p) => p.mode === 'Other UPI').reduce((s, p) => s + p.amount, 0),
          unmatchedCount: state.upiSettlements.filter((u) => u.status !== 'Matched').length,
        },
        totalApplicationsCreated: state.applications.filter((a) => a.submittedDate === input.date).length,
        remarks: input.remarks,
        status: variance === 0 ? 'Closed' : 'Closed with Variance',
        closedBy: actor.id,
        closedAt: new Date().toISOString(),
      }
      setState((prev) => ({
        ...prev,
        // Never delete or silently replace prior closing records; append immutable revision history!
        dailyClosings: [record, ...prev.dailyClosings],
        auditLogs: [
          buildAudit(
            actor,
            'DAY_CLOSED',
            'DailyClosing',
            record.id,
            `Closed day ${record.date} (Rev ${nextRevision} — ${record.status}). Expected ₹${record.expectedCash}, Actual ₹${record.actualCash}, Variance ₹${record.variance}.`,
            undefined,
            { revision: nextRevision, expectedCash: record.expectedCash, actualCash: record.actualCash, variance: record.variance },
          ),
          ...prev.auditLogs,
        ],
      }))
      queueIntegrationEvent('daily_closing.completed', ['n8n', 'email'], {
        date: record.date,
        revision: nextRevision,
        expectedCash: record.expectedCash,
        actualCash: record.actualCash,
        variance: record.variance,
      })
      pushToast({
        type: variance === 0 ? 'success' : 'warning',
        title: `Day ${record.date} closed (Rev ${nextRevision})`,
        description: variance === 0 ? 'Physical drawer matches Cash Book exactly.' : `Variance of ₹${variance} recorded.`,
      })
      return { ok: true, record }
    },
    [state, pushToast],
  )

  const reopenDay = useCallback(
    (date: string, reason: string) => {
      const locked = state.dailyClosings.find(
        (d) => d.date === date && (d.status === 'Closed' || d.status === 'Closed with Variance'),
      )
      if (!locked) {
        return { ok: false, error: `No locked closing record found for ${date}.` }
      }
      if (reason.trim().length < 10) {
        return { ok: false, error: 'Provide a clear audit reason (minimum 10 characters) to reopen a closed day.' }
      }
      const actor = state.employees.find((e) => e.id === state.activeEmployeeId) ?? state.employees[0]
      const now = new Date().toISOString()
      setState((prev) => ({
        ...prev,
        dailyClosings: prev.dailyClosings.map((d) =>
          d.id === locked.id
            ? {
                ...d,
                status: 'Reopened',
                reopenedBy: actor.id,
                reopenedAt: now,
                reopenedReason: reason.trim(),
              }
            : d,
        ),
        auditLogs: [
          buildAudit(
            actor,
            'DAY_REOPENED',
            'DailyClosing',
            locked.id,
            `Reopened closed day ${date} (Rev ${locked.revision ?? 1}) for correction. Reason: ${reason.trim()}`,
            { status: locked.status, expectedCash: locked.expectedCash, actualCash: locked.actualCash },
            { status: 'Reopened', reopenedBy: actor.fullName, reason: reason.trim() },
          ),
          ...prev.auditLogs,
        ],
      }))
      pushToast({
        type: 'warning',
        title: `Day ${date} reopened for correction`,
        description: `Previous Rev ${locked.revision ?? 1} preserved in history. Post a new closing revision once verified.`,
      })
      return { ok: true }
    },
    [state, pushToast],
  )

  const addEmployee = useCallback(
    (data: Omit<Employee, 'id' | 'code'>) => {
      const emp: Employee = {
        ...data,
        id: makeId('emp'),
        code: nextSequentialCode('EMP', state.employees.map((e) => e.code), 2),
      }
      setState((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        return {
          ...prev,
          employees: [...prev.employees, emp],
          auditLogs: [
            buildAudit(actor, 'CREATE', 'Employee', emp.code, `Added employee ${emp.fullName} (${emp.role}).`),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Employee added', description: emp.fullName })
      return emp
    },
    [state.employees, pushToast],
  )

  const updateEmployee = useCallback(
    (id: string, data: Partial<Employee>) => {
      setState((prev) => {
        const existing = prev.employees.find((e) => e.id === id)
        if (!existing) return prev
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        return {
          ...prev,
          employees: prev.employees.map((e) => (e.id === id ? { ...e, ...data } : e)),
          auditLogs: [
            buildAudit(actor, 'UPDATE', 'Employee', existing.code, `Updated employee ${existing.fullName}.`),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Employee updated' })
    },
    [pushToast],
  )

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }))
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }))
    pushToast({ type: 'info', title: 'All notifications marked read' })
  }, [pushToast])

  const prepareDueReminder = useCallback(
    (appId: string, channel: 'WhatsApp' | 'Email') => {
      const app = state.applications.find((a) => a.id === appId)
      const cust = state.customers.find((c) => c.id === app?.customerId)
      const svc = state.services.find((s) => s.id === app?.serviceId)
      const paid = state.payments.filter((p) => p.applicationId === appId).reduce((s, p) => s + p.amount, 0)
      const due = Math.max(0, (app?.totalFee ?? 0) - paid)
      const message = buildWhatsAppReminderPreview({
        customerName: cust?.fullName ?? 'Customer',
        mobile: cust?.mobile ?? '',
        appNumber: app?.appNumber ?? appId,
        serviceName: svc?.name ?? 'Service',
        dueAmount: due,
        centerName: state.settings.centerName,
      })
      queueIntegrationEvent('due.reminder_prepared', [channel === 'WhatsApp' ? 'whatsapp' : 'email', 'n8n'], {
        appNumber: app?.appNumber,
        mobile: cust?.mobile,
        dueAmount: due,
        channel,
      })
      const ntf: NotificationItem = {
        id: makeId('ntf'),
        type: 'System / Automation',
        severity: 'info',
        title: `${channel} reminder queued (Phase 3 Preview)`,
        message: `Prepared due reminder for ${cust?.fullName ?? 'Customer'} (${app?.appNumber}, ₹${due}). Connect n8n Cloud in Phase 3 to auto-send.`,
        relatedRoute: '/dues',
        relatedEntityId: appId,
        channelReadiness: ['In-App', channel],
        read: false,
        createdAt: new Date().toISOString(),
      }
      setState((prev) => ({ ...prev, notifications: [ntf, ...prev.notifications] }))
      pushToast({ type: 'info', title: `${channel} reminder prepared`, description: 'Queued locally for Phase 3 n8n automation.' })
      return message
    },
    [state, pushToast],
  )

  const updateSettings = useCallback(
    (next: CenterSettings) => {
      const saved: CenterSettings = { ...next, isDemoProfile: false }
      setState((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.activeEmployeeId) ?? prev.employees[0]
        return {
          ...prev,
          settings: saved,
          auditLogs: [
            buildAudit(actor, 'SETTINGS_UPDATED', 'Settings', saved.centerCode, `Updated center settings and automation preferences for ${saved.centerName}.`),
            ...prev.auditLogs,
          ],
        }
      })
      pushToast({ type: 'success', title: 'Settings saved locally' })
    },
    [pushToast],
  )

  const resetDemoData = useCallback(() => {
    localStorageAdapter.clear()
    setState(createSeedState())
    pushToast({ type: 'info', title: 'Demo dataset restored', description: 'All local changes reset to initial seed state.' })
  }, [pushToast])

  const value = useMemo<ERPContextValue>(
    () => ({
      state,
      activeEmployee,
      toasts,
      dismissToast,
      pushToast,
      setActiveEmployeeId,
      addCustomer,
      updateCustomer,
      localPreviewUrls,
      uploadDocument,
      updateDocumentStatus,
      updateDocumentLinks,
      revokeDocumentPreview,
      addService,
      updateService,
      toggleServiceActive,
      createApplication,
      updateApplicationStatus,
      updateApplicationFollowUp,
      addApplicationNote,
      toggleApplicationDocCheck,
      recordPayment,
      reversePayment,
      createPaymentAdjustment,
      addManualCashEntry,
      matchUpiEntry,
      flagUpiDispute,
      importUpiSettlements,
      flagPaymentDispute,
      addExpense,
      reverseExpense,
      closeDay,
      reopenDay,
      addEmployee,
      updateEmployee,
      markNotificationRead,
      markAllNotificationsRead,
      prepareDueReminder,
      updateSettings,
      resetDemoData,
    }),
    [
      state,
      activeEmployee,
      toasts,
      dismissToast,
      pushToast,
      setActiveEmployeeId,
      addCustomer,
      updateCustomer,
      localPreviewUrls,
      uploadDocument,
      updateDocumentStatus,
      updateDocumentLinks,
      revokeDocumentPreview,
      addService,
      updateService,
      toggleServiceActive,
      createApplication,
      updateApplicationStatus,
      updateApplicationFollowUp,
      addApplicationNote,
      toggleApplicationDocCheck,
      recordPayment,
      reversePayment,
      createPaymentAdjustment,
      addManualCashEntry,
      matchUpiEntry,
      flagUpiDispute,
      importUpiSettlements,
      flagPaymentDispute,
      addExpense,
      reverseExpense,
      closeDay,
      reopenDay,
      addEmployee,
      updateEmployee,
      markNotificationRead,
      markAllNotificationsRead,
      prepareDueReminder,
      updateSettings,
      resetDemoData,
    ],
  )

  return <ERPContext.Provider value={value}>{children}</ERPContext.Provider>
}

export function useERP(): ERPContextValue {
  const ctx = useContext(ERPContext)
  if (!ctx) throw new Error('useERP must be used within ERPProvider')
  return ctx
}
