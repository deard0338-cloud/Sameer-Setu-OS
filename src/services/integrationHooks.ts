// Integration Event Hook Layer (Phase 3 Readiness — No Live Network Calls)
// Logs structured event payloads locally so n8n Cloud Webhooks, WhatsApp Business API,
// and Email notifications can subscribe later without refactoring UI screens.

export type AutomationEventType =
  | 'application.created'
  | 'application.status_changed'
  | 'payment.recorded'
  | 'payment.reversed'
  | 'due.reminder_prepared'
  | 'daily_closing.completed'
  | 'document.uploaded'

export interface PreparedWebhookEvent {
  id: string
  event: AutomationEventType
  occurredAt: string
  channelTargets: ('n8n' | 'whatsapp' | 'email')[]
  payloadPreview: Record<string, unknown>
  deliveryState: 'Local Queue Only (Phase 3 Pending)'
}

const queuedEvents: PreparedWebhookEvent[] = []

export function queueIntegrationEvent(
  event: AutomationEventType,
  channelTargets: ('n8n' | 'whatsapp' | 'email')[],
  payloadPreview: Record<string, unknown>,
): PreparedWebhookEvent {
  const entry: PreparedWebhookEvent = {
    id: `EVT-${Date.now().toString(36).toUpperCase()}`,
    event,
    occurredAt: new Date().toISOString(),
    channelTargets,
    payloadPreview,
    deliveryState: 'Local Queue Only (Phase 3 Pending)',
  }
  queuedEvents.unshift(entry)
  if (queuedEvents.length > 50) queuedEvents.length = 50
  return entry
}

export function getQueuedIntegrationEvents(): PreparedWebhookEvent[] {
  return [...queuedEvents]
}

export function buildWhatsAppReminderPreview(params: {
  customerName: string
  mobile: string
  appNumber: string
  serviceName: string
  dueAmount: number
  centerName: string
}): string {
  return (
    `Namaskar ${params.customerName},\n` +
    `This is a reminder from ${params.centerName}.\n` +
    `Your application ${params.appNumber} (${params.serviceName}) has a pending balance of ₹${params.dueAmount.toLocaleString('en-IN')}.\n` +
    `Please visit the center or share your UPI payment reference to complete the balance.\n` +
    `Thank you.`
  )
}
