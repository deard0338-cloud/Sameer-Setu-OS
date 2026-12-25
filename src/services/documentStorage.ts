// Document Storage Service Contract (Phase 1 Local Preview -> Phase 2 Supabase Private Storage)
// IMPORTANT: In Phase 1, selected files live ONLY in ephemeral browser memory as object URLs.
// They are NOT permanently uploaded or persisted across reloads.

import { sanitizeStorageSegment } from '../lib/validation'

export const ALLOWED_DOC_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const
export const ALLOWED_DOC_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'] as const
export const MAX_DOC_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
export const MAX_DOC_FILE_SIZE_KB = 5 * 1024

export interface FileValidationResult {
  ok: boolean
  error?: string
  normalizedMime?: string
  sizeKB?: number
}

export function validateDocumentFile(file: File): FileValidationResult {
  const ext = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() ?? '' : ''
  const mime = file.type.toLowerCase()

  const extAllowed = (ALLOWED_DOC_EXTENSIONS as readonly string[]).includes(ext)
  const mimeAllowed = mime === '' || (ALLOWED_DOC_MIME_TYPES as readonly string[]).includes(mime)

  if (!extAllowed || !mimeAllowed) {
    return {
      ok: false,
      error: `Unsupported file type "${file.name}". Only PDF, JPG, JPEG, and PNG files are allowed.`,
    }
  }

  if (file.size === 0) {
    return {
      ok: false,
      error: 'Selected file is empty (0 bytes). Please choose a valid document.',
    }
  }

  if (file.size > MAX_DOC_FILE_SIZE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(2)
    return {
      ok: false,
      error: `File size (${mb} MB) exceeds the maximum allowed limit of 5 MB.`,
    }
  }

  const normalizedMime =
    mime && (ALLOWED_DOC_MIME_TYPES as readonly string[]).includes(mime)
      ? mime
      : ext === 'pdf'
        ? 'application/pdf'
        : ext === 'png'
          ? 'image/png'
          : 'image/jpeg'

  return {
    ok: true,
    normalizedMime,
    sizeKB: Math.max(1, Math.round(file.size / 1024)),
  }
}

export function buildPlannedStoragePath(customerId: string, docType: string, fileName: string): string {
  const ext = fileName.includes('.') ? fileName.split('.').pop()?.toLowerCase() ?? 'pdf' : 'pdf'
  const safeExt = (ALLOWED_DOC_EXTENSIONS as readonly string[]).includes(ext) ? ext : 'pdf'
  return `vault/${sanitizeStorageSegment(customerId)}/${sanitizeStorageSegment(docType)}_${Date.now()}.${safeExt}`
}

/**
 * Future Phase 2 Supabase Private Storage interface.
 * Implement with supabase.storage.from(bucket).upload / createSignedUrl in Phase 2.
 */
export interface PrivateStorageProvider {
  readonly mode: 'local-session-only' | 'supabase-private'
  createLocalPreviewUrl(file: File): string
  revokePreviewUrl(url: string): void
}

export const localSessionStorageProvider: PrivateStorageProvider = {
  mode: 'local-session-only',
  createLocalPreviewUrl(file: File): string {
    return URL.createObjectURL(file)
  },
  revokePreviewUrl(url: string): void {
    if (url.startsWith('blob:')) {
      URL.revokeObjectURL(url)
    }
  },
}
