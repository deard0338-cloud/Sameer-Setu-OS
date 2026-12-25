import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  Folder,
  FolderLock,
  Link2,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { Badge, StatusBadge } from '../components/ui/Badge'
import { EmptyState } from '../components/ui/EmptyState'
import { FormField } from '../components/ui/FormField'
import { Modal } from '../components/ui/Modal'
import { PageHeader } from '../components/ui/PageHeader'
import { useERP } from '../context/ERPContext'
import { formatDate, formatFileSize } from '../lib/format'
import {
  localSessionStorageProvider,
  validateDocumentFile,
} from '../services/documentStorage'
import type { DocumentStatus, DocumentType, VaultDocument } from '../types/erp'

const DOC_TYPES: DocumentType[] = [
  'Aadhaar Card',
  'PAN Card',
  'Ration Card',
  'Passport Photo',
  'Signature',
  'School LC / Bonafide',
  'Income Proof',
  'Bank Passbook',
  'Land Record (7/12)',
  'Electricity Bill',
  'Caste / Old Certificate',
  'Birth / Death Proof',
  'Business Registration',
  'Other',
]

export function DocumentVaultPage() {
  const {
    state,
    localPreviewUrls,
    uploadDocument,
    updateDocumentStatus,
    updateDocumentLinks,
    revokeDocumentPreview,
  } = useERP()
  const location = useLocation()
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('ALL')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [typeFilter, setTypeFilter] = useState<string>('ALL')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [previewDoc, setPreviewDoc] = useState<VaultDocument | null>(null)
  const [rejectRemarks, setRejectRemarks] = useState('')
  const [linkDraftIds, setLinkDraftIds] = useState<string[]>([])

  // Upload form state with real File selection & temporary preview URL lifecycle
  const [uCustId, setUCustId] = useState(state.customers[0]?.id ?? '')
  const [uDocType, setUDocType] = useState<DocumentType>('Aadhaar Card')
  const [uFile, setUFile] = useState<File | null>(null)
  const [uDraftPreviewUrl, setUDraftPreviewUrl] = useState<string | null>(null)
  const [uFileName, setUFileName] = useState('')
  const [uFileSize, setUFileSize] = useState(0)
  const [uMime, setUMime] = useState('application/pdf')
  const [uExpiry, setUExpiry] = useState('')
  const [uRemarks, setURemarks] = useState('')
  const [uLinkedAppIds, setULinkedAppIds] = useState<string[]>([])
  const [uError, setUError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const clearDraftPreview = () => {
    setUDraftPreviewUrl((prev) => {
      if (prev) localSessionStorageProvider.revokePreviewUrl(prev)
      return null
    })
  }

  useEffect(() => {
    return () => {
      if (uDraftPreviewUrl) localSessionStorageProvider.revokePreviewUrl(uDraftPreviewUrl)
    }
  }, [uDraftPreviewUrl])

  useEffect(() => {
    const st = location.state as { customerId?: string } | null
    if (st?.customerId) {
      setSelectedCustomerId(st.customerId)
      setUCustId(st.customerId)
    }
  }, [location.state])

  const docCountsByCustomer = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of state.documents) m.set(d.customerId, (m.get(d.customerId) ?? 0) + 1)
    return m
  }, [state.documents])

  const duplicateCheck = useMemo(() => {
    const existingForCust = state.documents.filter((d) => d.customerId === uCustId)
    const sameType = existingForCust.find((d) => d.docType === uDocType)
    const sameFileName = uFileName.trim()
      ? existingForCust.find((d) => d.fileName.toLowerCase() === uFileName.trim().toLowerCase())
      : undefined
    return { sameType, sameFileName }
  }, [state.documents, uCustId, uDocType, uFileName])

  const customerAppsForUpload = useMemo(
    () => state.applications.filter((a) => a.customerId === uCustId),
    [state.applications, uCustId],
  )

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.documents.filter((d) => {
      if (selectedCustomerId !== 'ALL' && d.customerId !== selectedCustomerId) return false
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false
      if (typeFilter !== 'ALL' && d.docType !== typeFilter) return false
      if (!q) return true
      const cust = state.customers.find((c) => c.id === d.customerId)
      return (
        d.fileName.toLowerCase().includes(q) ||
        d.docType.toLowerCase().includes(q) ||
        (cust?.fullName ?? '').toLowerCase().includes(q)
      )
    })
  }, [state.documents, state.customers, selectedCustomerId, statusFilter, typeFilter, query])

  const resetUploadForm = () => {
    clearDraftPreview()
    setUFile(null)
    setUFileName('')
    setUFileSize(0)
    setUMime('application/pdf')
    setUExpiry('')
    setURemarks('')
    setULinkedAppIds([])
    setUError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleFileChange = (file: File | undefined) => {
    clearDraftPreview()
    if (!file) {
      setUFile(null)
      setUFileName('')
      setUFileSize(0)
      return
    }
    const check = validateDocumentFile(file)
    if (!check.ok) {
      setUFile(null)
      setUFileName('')
      setUFileSize(0)
      setUError(check.error ?? 'Invalid file selected.')
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    setUFile(file)
    setUFileName(file.name)
    setUFileSize(check.sizeKB ?? 1)
    setUMime(check.normalizedMime ?? 'application/pdf')
    setUDraftPreviewUrl(localSessionStorageProvider.createLocalPreviewUrl(file))
    setUError('')
  }

  const handleUploadSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!uCustId) {
      setUError('Select a customer folder.')
      return
    }
    if (!uFile) {
      setUError('Please select a valid PDF, JPG, JPEG, or PNG file (max 5 MB).')
      return
    }
    const recheck = validateDocumentFile(uFile)
    if (!recheck.ok) {
      setUError(recheck.error ?? 'Invalid file selected.')
      return
    }
    uploadDocument({
      customerId: uCustId,
      linkedApplicationIds: uLinkedAppIds,
      docType: uDocType,
      fileName: uFile.name,
      fileSizeKB: recheck.sizeKB ?? 1,
      mimeType: recheck.normalizedMime ?? uMime,
      expiryDate: uExpiry || undefined,
      remarks: uRemarks.trim() || undefined,
      localFile: uFile,
    })
    resetUploadForm()
    setUploadOpen(false)
  }

  const verifiedCount = state.documents.filter((d) => d.status === 'Verified').length
  const pendingCount = state.documents.filter((d) => d.status === 'Pending Verification').length
  const attentionCount = state.documents.filter((d) => d.status === 'Expired' || d.status === 'Rejected').length
  const livePreviewUrl = previewDoc ? localPreviewUrls[previewDoc.id] : undefined
  const previewCustomerApps = previewDoc
    ? state.applications.filter((a) => a.customerId === previewDoc.customerId)
    : []

  const getLinkedCount = (doc: VaultDocument) => {
    const ids = new Set([...(doc.linkedApplicationIds ?? []), ...(doc.applicationId ? [doc.applicationId] : [])])
    return ids.size
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Document Vault"
        subtitle="Customer-wise document management • Multi-application linking • Local preview only (not permanently stored yet)"
        badge={<Badge tone="amber" icon={<FolderLock className="h-3 w-3" />}>Phase 1 • Temporary Local Preview</Badge>}
        actions={
          <button
            type="button"
            onClick={() => {
              setUCustId(selectedCustomerId !== 'ALL' ? selectedCustomerId : state.customers[0]?.id ?? '')
              resetUploadForm()
              setUploadOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Upload className="h-4 w-4" /> Select & Stage Document
          </button>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <strong>Phase 1 Storage Notice:</strong> Files selected in this screen are validated in-browser (PDF, JPG, JPEG, PNG • max 5 MB)
          and previewed via temporary browser memory only. <strong>Files are NOT permanently uploaded or stored.</strong>{' '}
          Supabase Private Storage with signed URLs connects in Phase 2.
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Records</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{state.documents.length}</div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="text-xs font-medium text-emerald-800">Verified</div>
          <div className="mt-1 text-2xl font-bold text-emerald-900 tabular-nums">{verifiedCount}</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="text-xs font-medium text-amber-800">Pending Verification</div>
          <div className="mt-1 text-2xl font-bold text-amber-900 tabular-nums">{pendingCount}</div>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
          <div className="text-xs font-medium text-rose-800">Expired / Rejected</div>
          <div className="mt-1 text-2xl font-bold text-rose-900 tabular-nums">{attentionCount}</div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
        {/* Customer Folder Tree */}
        <aside className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <div className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Customer Folders
          </div>
          <ul className="max-h-[460px] space-y-0.5 overflow-y-auto pr-1">
            <li>
              <button
                type="button"
                onClick={() => setSelectedCustomerId('ALL')}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                  selectedCustomerId === 'ALL' ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Folder className="h-4 w-4 shrink-0" /> All Customers
                </span>
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                  {state.documents.length}
                </span>
              </button>
            </li>
            {state.customers.map((c) => {
              const count = docCountsByCustomer.get(c.id) ?? 0
              const active = selectedCustomerId === c.id
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedCustomerId(c.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                      active ? 'bg-blue-50 font-semibold text-blue-700' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Folder className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                      <span className="truncate">{c.fullName}</span>
                    </span>
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                      {count}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        {/* Document Grid & Filters */}
        <div className="space-y-4">
          <search className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                className="erp-input pl-9"
                placeholder="Search file name, doc type, or customer..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter by document type"
              className="erp-select sm:w-48"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="ALL">All Doc Types</option>
              {DOC_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {dt}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by verification status"
              className="erp-select sm:w-44"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="Verified">Verified</option>
              <option value="Pending Verification">Pending Verification</option>
              <option value="Expired">Expired</option>
              <option value="Rejected">Rejected</option>
            </select>
          </search>

          {filteredDocs.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-6 w-6" />}
              title="No documents match your filters"
              description="Select a PDF, JPG, JPEG, or PNG document (max 5 MB) to preview locally."
              action={
                <button
                  type="button"
                  onClick={() => {
                    resetUploadForm()
                    setUploadOpen(true)
                  }}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Select & Stage Document
                </button>
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredDocs.map((doc) => {
                const cust = state.customers.find((c) => c.id === doc.customerId)
                const hasLivePreview = Boolean(localPreviewUrls[doc.id])
                const linkedCount = getLinkedCount(doc)
                return (
                  <article
                    key={doc.id}
                    className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-blue-300 hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <FileText className="h-5 w-5" />
                      </div>
                      <StatusBadge status={doc.status} />
                    </div>
                    <h3 className="mt-3 text-sm font-semibold text-slate-900">{doc.docType}</h3>
                    <p className="truncate text-xs text-slate-500" title={doc.fileName}>
                      {doc.fileName}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {hasLivePreview ? (
                        <Badge tone="blue">Local Preview Ready</Badge>
                      ) : (
                        <Badge tone="slate">Metadata Only</Badge>
                      )}
                      {linkedCount > 0 && (
                        <Badge tone="teal" icon={<Link2 className="h-3 w-3" />}>
                          {linkedCount} app{linkedCount > 1 ? 's' : ''}
                        </Badge>
                      )}
                    </div>
                    <div className="mt-2.5 space-y-1 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Customer</span>
                        <span className="truncate font-semibold text-slate-800">{cust?.fullName}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Size / Added</span>
                        <span className="tabular-nums">
                          {formatFileSize(doc.fileSizeKB)} • {formatDate(doc.uploadedAt)}
                        </span>
                      </div>
                      {doc.expiryDate && (
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-400">Expiry</span>
                          <span className="font-medium text-amber-700 tabular-nums">{formatDate(doc.expiryDate)}</span>
                        </div>
                      )}
                    </div>
                    {doc.remarks && (
                      <p className="mt-2 text-[11px] italic text-rose-700">Note: {doc.remarks}</p>
                    )}
                    <div className="mt-auto flex items-center gap-1.5 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewDoc(doc)
                          setRejectRemarks(doc.remarks ?? '')
                          const existingLinks = new Set([
                            ...(doc.linkedApplicationIds ?? []),
                            ...(doc.applicationId ? [doc.applicationId] : []),
                          ])
                          setLinkDraftIds([...existingLinks])
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Preview / Link
                      </button>
                      {doc.status !== 'Verified' && (
                        <button
                          type="button"
                          onClick={() => updateDocumentStatus(doc.id, 'Verified')}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                          title="Quick Verify"
                          aria-label={`Verify ${doc.fileName}`}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Upload / Local Stage Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => {
          resetUploadForm()
          setUploadOpen(false)
        }}
        title="Select Document for Local Vault"
        subtitle="Validates PDF, JPG, JPEG, or PNG up to 5 MB. Temporary local preview only — not permanently uploaded."
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                resetUploadForm()
                setUploadOpen(false)
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="vault-upload-form"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Stage Document Locally
            </button>
          </>
        }
      >
        <form id="vault-upload-form" onSubmit={handleUploadSubmit} className="space-y-4">
          <FormField label="Customer Folder" htmlFor="v-cust" required>
            <select
              id="v-cust"
              className="erp-select"
              value={uCustId}
              onChange={(e) => {
                setUCustId(e.target.value)
                setULinkedAppIds([])
              }}
            >
              {state.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.customerCode})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Document Type" htmlFor="v-type" required>
            <select
              id="v-type"
              className="erp-select"
              value={uDocType}
              onChange={(e) => setUDocType(e.target.value as DocumentType)}
            >
              {DOC_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {dt}
                </option>
              ))}
            </select>
          </FormField>

          {(duplicateCheck.sameType || duplicateCheck.sameFileName) && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <strong>Duplicate Warning:</strong>{' '}
                {duplicateCheck.sameFileName
                  ? `A document named "${duplicateCheck.sameFileName.fileName}" already exists for this customer.`
                  : `This customer already has a "${uDocType}" (${duplicateCheck.sameType?.fileName}) in the vault. Consider linking the existing record to multiple applications instead.`}
              </div>
            </div>
          )}

          <FormField
            label="Select File (PDF, JPG, JPEG, PNG • Max 5 MB)"
            htmlFor="v-file"
            required
            error={uError}
          >
            <input
              ref={fileInputRef}
              id="v-file"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="block w-full rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-blue-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-700"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
          </FormField>

          {uFile && uDraftPreviewUrl && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-900">{uFileName}</span>
                  <span className="ml-2 text-slate-500 tabular-nums">
                    {formatFileSize(uFileSize)} • {uMime}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearDraftPreview()
                    setUFile(null)
                    setUFileName('')
                    setUFileSize(0)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              </div>
              {uMime.startsWith('image/') ? (
                <img
                  src={uDraftPreviewUrl}
                  alt={`Preview of ${uFileName}`}
                  className="max-h-48 w-full rounded-lg border border-slate-200 bg-white object-contain"
                />
              ) : (
                <iframe
                  src={uDraftPreviewUrl}
                  title={`PDF preview of ${uFileName}`}
                  className="h-48 w-full rounded-lg border border-slate-200 bg-white"
                />
              )}
              <div className="mt-2 text-[11px] font-medium text-amber-800">
                Status: Selected locally in browser memory — NOT permanently uploaded.
              </div>
            </div>
          )}

          {customerAppsForUpload.length > 0 && (
            <fieldset className="rounded-xl border border-slate-200 p-3">
              <legend className="px-1 text-xs font-semibold text-slate-700">
                Link to Multiple Applications (Optional)
              </legend>
              <div className="mt-1.5 max-h-32 space-y-1.5 overflow-y-auto">
                {customerAppsForUpload.map((app) => {
                  const svc = state.services.find((s) => s.id === app.serviceId)
                  const checked = uLinkedAppIds.includes(app.id)
                  return (
                    <label key={app.id} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setULinkedAppIds((prev) =>
                            checked ? prev.filter((id) => id !== app.id) : [...prev, app.id],
                          )
                        }
                        className="h-4 w-4 rounded accent-blue-600"
                      />
                      <span className="tabular-nums font-semibold">{app.appNumber}</span>
                      <span className="truncate text-slate-500">— {svc?.name}</span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Expiry Date (Optional)" htmlFor="v-exp" hint="Useful for Income Certs / Agreements">
              <input id="v-exp" type="date" className="erp-input" value={uExpiry} onChange={(e) => setUExpiry(e.target.value)} />
            </FormField>
            <FormField label="Remarks (No sensitive ID numbers)" htmlFor="v-rem">
              <input id="v-rem" type="text" className="erp-input" value={uRemarks} onChange={(e) => setURemarks(e.target.value)} placeholder="e.g. Clear color scan" />
            </FormField>
          </div>
        </form>
      </Modal>

      {/* Inspect / Preview / Link Multiple Applications Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.docType ?? 'Document Preview'}
        subtitle={previewDoc?.fileName}
        size="lg"
        footer={
          previewDoc && (
            <>
              {livePreviewUrl && (
                <button
                  type="button"
                  onClick={() => revokeDocumentPreview(previewDoc.id)}
                  className="mr-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Release Preview Memory
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  updateDocumentStatus(previewDoc.id, 'Rejected' as DocumentStatus, rejectRemarks || 'Needs clearer re-scan')
                  setPreviewDoc(null)
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <XCircle className="h-4 w-4" /> Reject
              </button>
              <button
                type="button"
                onClick={() => {
                  updateDocumentStatus(previewDoc.id, 'Expired', rejectRemarks || 'Document expired')
                  setPreviewDoc(null)
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                <ShieldAlert className="h-4 w-4" /> Mark Expired
              </button>
              <button
                type="button"
                onClick={() => {
                  updateDocumentStatus(previewDoc.id, 'Verified', rejectRemarks)
                  setPreviewDoc(null)
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" /> Mark Verified
              </button>
            </>
          )
        }
      >
        {previewDoc && (
          <div className="space-y-4">
            {livePreviewUrl ? (
              <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/40 p-3">
                <div className="flex items-center justify-between text-xs text-blue-900">
                  <span className="font-semibold">Live Local Session Preview</span>
                  <span className="text-[11px]">Temporary object URL — expires on reload</span>
                </div>
                {previewDoc.mimeType.startsWith('image/') ? (
                  <img
                    src={livePreviewUrl}
                    alt={`Local preview of ${previewDoc.fileName}`}
                    className="max-h-80 w-full rounded-lg border border-slate-200 bg-white object-contain"
                  />
                ) : (
                  <iframe
                    src={livePreviewUrl}
                    title={`Local PDF preview of ${previewDoc.fileName}`}
                    className="h-80 w-full rounded-lg border border-slate-200 bg-white"
                  />
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 py-8 text-center">
                <FileText className="h-10 w-10 text-slate-400" />
                <div className="mt-2 text-sm font-semibold text-slate-800">{previewDoc.fileName}</div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {previewDoc.mimeType} • {formatFileSize(previewDoc.fileSizeKB)}
                </div>
                <div className="mt-3 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-medium text-amber-900">
                  No local file binary in this session — Supabase Private Storage signed URLs connect in Phase 2
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Planned Phase 2 Private Bucket Path (Not Uploaded Yet)
              </div>
              <code className="mt-1 block break-all font-mono text-slate-800">{previewDoc.storagePath}</code>
            </div>

            {previewCustomerApps.length > 0 && (
              <fieldset className="rounded-xl border border-slate-200 p-3.5">
                <legend className="px-1 text-xs font-semibold text-slate-700">
                  Linked Applications ({linkDraftIds.length}) — Reuse 1 document across multiple apps
                </legend>
                <div className="mt-2 space-y-2">
                  {previewCustomerApps.map((app) => {
                    const svc = state.services.find((s) => s.id === app.serviceId)
                    const checked = linkDraftIds.includes(app.id)
                    return (
                      <label key={app.id} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setLinkDraftIds((prev) =>
                              checked ? prev.filter((id) => id !== app.id) : [...prev, app.id],
                            )
                          }
                          className="h-4 w-4 rounded accent-blue-600"
                        />
                        <span className="font-semibold tabular-nums">{app.appNumber}</span>
                        <span className="text-slate-500">— {svc?.name} ({app.status})</span>
                      </label>
                    )
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => updateDocumentLinks(previewDoc.id, linkDraftIds)}
                  className="mt-3 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Save Application Links
                </button>
              </fieldset>
            )}

            <FormField label="Verification Remarks" htmlFor="v-ver-rem">
              <input
                id="v-ver-rem"
                type="text"
                className="erp-input"
                value={rejectRemarks}
                onChange={(e) => setRejectRemarks(e.target.value)}
                placeholder="Reason for rejection or verification note..."
              />
            </FormField>
          </div>
        )}
      </Modal>
    </div>
  )
}
