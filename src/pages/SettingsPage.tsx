import { AlertTriangle, Database, Download, RotateCcw, Save, ShieldCheck, Webhook } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge } from '../components/ui/Badge'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { Tabs } from '../components/ui/Tabs'
import { INTEGRATION_CONTRACTS } from '../config/integrations'
import { useERP } from '../context/ERPContext'
import { exportToJSON, todayISO } from '../lib/format'
import { isValidEmail, isValidIndianMobile, isValidPincode } from '../lib/validation'
import { getQueuedIntegrationEvents } from '../services/integrationHooks'

type SettingsTab = 'center' | 'rules' | 'integrations' | 'data'

export function SettingsPage() {
  const { state, updateSettings, resetDemoData } = useERP()
  const [tab, setTab] = useState<SettingsTab>('center')
  const [draft, setDraft] = useState(state.settings)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const queuedEvents = getQueuedIntegrationEvents()

  const handleSave = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (draft.centerName.trim().length < 2) next.centerName = 'Center name is required.'
    if (draft.phone && !isValidIndianMobile(draft.phone)) next.phone = 'Enter a valid 10-digit Indian phone number.'
    if (draft.email && !isValidEmail(draft.email)) next.email = 'Enter a valid email address.'
    if (draft.pincode && !isValidPincode(draft.pincode)) next.pincode = 'PIN code must be 6 digits.'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    updateSettings({
      ...draft,
      centerName: draft.centerName.trim(),
      isDemoProfile: false,
    })
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle="Center configuration, financial safety rules & future integration readiness (Phase 2 / Phase 3)"
      />

      <Tabs
        ariaLabel="Settings sections"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'center', label: 'Center Profile' },
          { id: 'rules', label: 'Financial Rules & Automation Prefs' },
          { id: 'integrations', label: 'Future Integrations Readiness' },
          { id: 'data', label: 'Local Data & Backup' },
        ]}
      />

      {tab === 'center' && (
        <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs" noValidate>
          {state.settings.isDemoProfile !== false && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <strong>Placeholder Demo Business Details Active:</strong> The pre-filled center name, address, phone,
                district, and license number are sample demo values — <strong>not actual business details</strong>.
                Update and save your real center details below to clear this warning across receipts and headers.
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Center Name" htmlFor="st-name" required error={errors.centerName}>
              <input id="st-name" type="text" className="erp-input" value={draft.centerName} onChange={(e) => { setDraft({ ...draft, centerName: e.target.value }); setErrors((p) => ({ ...p, centerName: '' })) }} />
            </FormField>
            <FormField label="Center Code" htmlFor="st-code" required>
              <input id="st-code" type="text" className="erp-input" value={draft.centerCode} onChange={(e) => setDraft({ ...draft, centerCode: e.target.value })} />
            </FormField>
            <FormField label="Owner Name" htmlFor="st-owner">
              <input id="st-owner" type="text" className="erp-input" value={draft.ownerName} onChange={(e) => setDraft({ ...draft, ownerName: e.target.value })} />
            </FormField>
            <FormField label="CSC / License / GST No." htmlFor="st-lic">
              <input id="st-lic" type="text" className="erp-input" value={draft.gstOrLicenseNo} onChange={(e) => setDraft({ ...draft, gstOrLicenseNo: e.target.value })} />
            </FormField>
            <FormField label="Phone" htmlFor="st-phone" error={errors.phone}>
              <input id="st-phone" type="tel" inputMode="numeric" className="erp-input tabular-nums" value={draft.phone} onChange={(e) => { setDraft({ ...draft, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }); setErrors((p) => ({ ...p, phone: '' })) }} />
            </FormField>
            <FormField label="Email" htmlFor="st-email" error={errors.email}>
              <input id="st-email" type="email" className="erp-input" value={draft.email} onChange={(e) => { setDraft({ ...draft, email: e.target.value }); setErrors((p) => ({ ...p, email: '' })) }} />
            </FormField>
            <FormField label="Address" htmlFor="st-addr" className="sm:col-span-2">
              <input id="st-addr" type="text" className="erp-input" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
            </FormField>
            <FormField label="District" htmlFor="st-dist">
              <input id="st-dist" type="text" className="erp-input" value={draft.district} onChange={(e) => setDraft({ ...draft, district: e.target.value })} />
            </FormField>
            <FormField label="State" htmlFor="st-state">
              <input id="st-state" type="text" className="erp-input" value={draft.state} onChange={(e) => setDraft({ ...draft, state: e.target.value })} />
            </FormField>
            <FormField label="PIN Code" htmlFor="st-pin" error={errors.pincode}>
              <input id="st-pin" type="text" inputMode="numeric" className="erp-input tabular-nums" value={draft.pincode} onChange={(e) => { setDraft({ ...draft, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }); setErrors((p) => ({ ...p, pincode: '' })) }} />
            </FormField>
            <FormField label="Default Opening Cash (₹)" htmlFor="st-open">
              <input
                id="st-open"
                type="text"
                inputMode="numeric"
                className="erp-input tabular-nums"
                value={String(draft.rules.openingCashDefault)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    rules: { ...draft.rules, openingCashDefault: Number(e.target.value.replace(/\D/g, '')) || 0 },
                  })
                }
              />
            </FormField>
            <FormField label="Receipt Prefix" htmlFor="st-rpref">
              <input id="st-rpref" type="text" className="erp-input" value={draft.receiptPrefix} onChange={(e) => setDraft({ ...draft, receiptPrefix: e.target.value })} />
            </FormField>
            <FormField label="Application Prefix" htmlFor="st-apref">
              <input id="st-apref" type="text" className="erp-input" value={draft.appPrefix} onChange={(e) => setDraft({ ...draft, appPrefix: e.target.value })} />
            </FormField>
            <FormField label="Default Follow-up Days" htmlFor="st-fudays">
              <input
                id="st-fudays"
                type="text"
                inputMode="numeric"
                className="erp-input tabular-nums"
                value={String(draft.rules.defaultFollowUpDays)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    rules: { ...draft.rules, defaultFollowUpDays: Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1) },
                  })
                }
              />
            </FormField>
            <FormField label="Receipt Footer Note" htmlFor="st-foot" className="sm:col-span-2">
              <textarea id="st-foot" rows={2} className="erp-textarea" value={draft.receiptFooterNote} onChange={(e) => setDraft({ ...draft, receiptFooterNote: e.target.value })} />
            </FormField>
          </div>
          <div className="flex justify-end pt-2">
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">
              <Save className="h-4 w-4" /> Save Center Profile
            </button>
          </div>
        </form>
      )}

      {tab === 'rules' && (
        <form onSubmit={handleSave} className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <fieldset className="space-y-3">
            <legend className="text-sm font-bold text-slate-900">Financial Governance Rules</legend>
            {[
              { key: 'allowPartialPayments' as const, label: 'Allow partial and multiple installment payments per application' },
              { key: 'requireUtrForUpi' as const, label: 'Require UTR reference number for Google Pay, PhonePe & Other UPI payments' },
              { key: 'requireReversalReason' as const, label: 'Require mandatory audit reason for all reversals & adjustments' },
              { key: 'lockClosedDays' as const, label: 'Protect closed days from accidental back-dated edits (enforced in Phase 2 RLS)' },
            ].map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-800 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={draft.rules[item.key]}
                  onChange={(e) => setDraft({ ...draft, rules: { ...draft.rules, [item.key]: e.target.checked } })}
                  className="h-4 w-4 rounded accent-blue-600"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className="space-y-3 border-t border-slate-100 pt-4">
            <legend className="text-sm font-bold text-slate-900">Automation Preferences (Phase 3 n8n Cloud Triggers)</legend>
            <p className="text-xs text-slate-500">These toggles store your desired workflow rules locally; live WhatsApp/Email delivery starts in Phase 3.</p>
            {[
              { key: 'whatsappOnApplicationCreated' as const, label: 'WhatsApp: Instant receipt acknowledgement on New Application' },
              { key: 'whatsappOnReadyForDelivery' as const, label: 'WhatsApp: Notify citizen when status changes to Ready' },
              { key: 'whatsappOnDueReminder' as const, label: 'WhatsApp: Allow one-click pending due reminders' },
              { key: 'emailDailyClosingSummary' as const, label: 'Email: Send Daily Cash & UPI Closing summary to owner' },
              { key: 'emailHighValueReversalAlert' as const, label: 'Email: Alert owner on any payment reversal / adjustment' },
            ].map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-800 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={draft.automationPreferences[item.key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      automationPreferences: { ...draft.automationPreferences, [item.key]: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </fieldset>

          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">
              <Save className="h-4 w-4" /> Save Preferences
            </button>
          </div>
        </form>
      )}

      {tab === 'integrations' && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
            <div>
              <strong>Security Verified — Zero Credentials in Frontend:</strong> No Supabase keys, n8n URLs, WhatsApp tokens,
              or SMTP credentials are stored or exposed. Clean adapter layers are ready in{' '}
              <code className="rounded bg-white px-1 py-0.5 font-mono">src/services/storageAdapter.ts</code> and{' '}
              <code className="rounded bg-white px-1 py-0.5 font-mono">src/services/integrationHooks.ts</code>.
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {INTEGRATION_CONTRACTS.map((item) => (
              <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {item.phase === 'Phase 2' ? (
                      <Database className="h-4.5 w-4.5 text-blue-600" />
                    ) : (
                      <Webhook className="h-4.5 w-4.5 text-violet-600" />
                    )}
                    <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
                  </div>
                  <Badge tone={item.phase === 'Phase 2' ? 'blue' : 'violet'}>{item.phase}</Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.description}</p>
                <div className="mt-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Planned Capabilities</div>
                  <ul className="mt-1 space-y-1 text-xs text-slate-700">
                    {item.plannedCapabilities.map((cap) => (
                      <li key={cap}>• {cap}</li>
                    ))}
                  </ul>
                </div>
                <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                  <strong>Env placeholders:</strong>{' '}
                  <code className="font-mono">{item.envPlaceholders.join(', ')}</code>
                </div>
                <div className="mt-2 text-[11px] font-semibold text-amber-700">Status: {item.status}</div>
              </article>
            ))}
          </div>

          {queuedEvents.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="mb-2 text-sm font-bold text-slate-900">
                Session Event Queue Preview ({queuedEvents.length})
              </h3>
              <p className="mb-3 text-xs text-slate-500">
                Events emitted during this browser session — ready to forward to n8n Cloud in Phase 3.
              </p>
              <div className="space-y-2">
                {queuedEvents.slice(0, 6).map((evt) => (
                  <div key={evt.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-blue-700">{evt.event}</span>
                      <span className="text-[11px] text-slate-500">{evt.deliveryState}</span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-600">{JSON.stringify(evt.payloadPreview)}</div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'data' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900">Export Local ERP Snapshot</h3>
            <p className="mt-1 text-xs text-slate-500">
              Download your complete current browser dataset (customers, apps, payments, cash book, audit logs) as JSON.
            </p>
            <button
              type="button"
              onClick={() => exportToJSON(`setu-erp-backup-${todayISO()}.json`, state)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-4 w-4" /> Download JSON Backup
            </button>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-5 shadow-xs">
            <h3 className="text-sm font-bold text-rose-900">Reset Demo Data</h3>
            <p className="mt-1 text-xs text-rose-800/80">
              Clears localStorage and restores the original realistic Setu Center sample dataset (30 services, 16 customers, 20 apps, payments & reversals).
            </p>
            <button
              type="button"
              onClick={resetDemoData}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <RotateCcw className="h-4 w-4" /> Restore Initial Sample Data
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
