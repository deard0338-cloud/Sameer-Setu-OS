// Reusable client-side validation helpers (UX layer only; server/RLS validation arrives in Phase 2)

export function isValidIndianMobile(value: string): boolean {
  const digits = value.replace(/\D/g, '')
  return /^[6-9]\d{9}$/.test(digits)
}

export function normalizeMobile(value: string): string {
  return value.replace(/\D/g, '').slice(-10)
}

export function isValidEmail(value: string): boolean {
  if (!value.trim()) return true
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export function isValidPincode(value: string): boolean {
  if (!value.trim()) return true
  return /^\d{6}$/.test(value.trim())
}

export function isValidPositiveAmount(value: number | string): boolean {
  const s = String(value).trim()
  if (!s || /^-/.test(s) || /e/i.test(s)) return false
  const n = Number(s)
  return Number.isFinite(n) && n > 0
}

export function isValidNonNegativeAmount(value: number | string): boolean {
  const s = String(value).trim()
  if (!s || /^-/.test(s) || /e/i.test(s)) return false
  const n = Number(s)
  return Number.isFinite(n) && n >= 0
}

export function roundCurrency(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100
}

export function normalizeUtr(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '')
}

export function isValidUtrReference(value: string): boolean {
  const normalized = normalizeUtr(value)
  // Standard Indian UPI UTR / RRN references are alphanumeric, typically 6 to 22 chars (12 digits standard)
  return /^[A-Z0-9]{6,22}$/.test(normalized)
}

export function sanitizeStorageSegment(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
