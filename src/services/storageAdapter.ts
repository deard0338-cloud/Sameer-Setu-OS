// Storage Adapter Abstraction
// Phase 1: Uses browser localStorage for fast, offline-capable frontend persistence.
// Phase 2: Swap implementation to SupabaseRepository without changing UI components.

import type { ERPState } from '../types/erp'

const STORAGE_KEY = 'setu_smart_erp_state_v1'

export interface StorageAdapter {
  load(): ERPState | null
  save(state: ERPState): void
  clear(): void
}

export const localStorageAdapter: StorageAdapter = {
  load(): ERPState | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw) as ERPState
      if (!parsed || !Array.isArray(parsed.customers) || !Array.isArray(parsed.services)) {
        return null
      }
      // Migrate old placeholder center details to Sameer Xerox & Computer CSC Center
      if (
        parsed.settings &&
        (parsed.settings.centerName === 'Shivneri Setu Kendra' ||
          parsed.settings.centerName === 'Shivneri Setu Kendra (Demo)')
      ) {
        parsed.settings = {
          ...parsed.settings,
          isDemoProfile: false,
          centerName: 'SAMEER XEROX & COMPUTER CSC CENTER',
          centerCode: 'MH-ASHTI-CSC',
          ownerName: 'Sameer',
          phone: '8625820706',
          email: parsed.settings.email === 'office@setukendra.example' ? '' : parsed.settings.email,
          address: 'Near Chhatrapati Chowk, Ashti',
          district: 'Beed',
          state: 'Maharashtra',
          pincode: '414203',
          gstOrLicenseNo: 'CSC / SETU SERVICE CENTER',
          receiptFooterNote:
            'Government / statutory fees are remitted to respective government portals. Please retain this official receipt for certificate delivery and future reference.',
        }
      }
      // Migrate legacy placeholder employee names to Sameer Bhaiya, Arbaz, Shubham
      if (Array.isArray(parsed.employees)) {
        const nameMap: Record<string, { fullName: string; email?: string; phone?: string }> = {
          'Rajesh Kulkarni': { fullName: 'Sameer Bhaiya', email: 'sameer@sameercsc.example', phone: '8625820706' },
          'Priya Deshmukh': { fullName: 'Arbaz', email: 'arbaz@sameercsc.example' },
          'Amit Patil': { fullName: 'Shubham', email: 'shubham@sameercsc.example' },
        }
        parsed.employees = parsed.employees.map((emp) => {
          const mapped = nameMap[emp.fullName]
          return mapped
            ? {
                ...emp,
                fullName: mapped.fullName,
                email: mapped.email ?? emp.email,
                phone: mapped.phone ?? emp.phone,
              }
            : emp
        })
      }
      if (Array.isArray(parsed.auditLogs)) {
        parsed.auditLogs = parsed.auditLogs.map((log) => ({
          ...log,
          actorName:
            log.actorName === 'Rajesh Kulkarni'
              ? 'Sameer Bhaiya'
              : log.actorName === 'Priya Deshmukh'
                ? 'Arbaz'
                : log.actorName === 'Amit Patil'
                  ? 'Shubham'
                  : log.actorName,
          summary: log.summary
            .replaceAll('Rajesh Kulkarni', 'Sameer Bhaiya')
            .replaceAll('Priya Deshmukh', 'Arbaz')
            .replaceAll('Amit Patil', 'Shubham'),
        }))
      }
      if (Array.isArray(parsed.applications)) {
        parsed.applications = parsed.applications.map((app) => ({
          ...app,
          notes: app.notes.map((n) => ({
            ...n,
            authorName:
              n.authorName === 'Rajesh Kulkarni'
                ? 'Sameer Bhaiya'
                : n.authorName === 'Priya Deshmukh'
                  ? 'Arbaz'
                  : n.authorName === 'Amit Patil'
                    ? 'Shubham'
                    : n.authorName,
          })),
        }))
      }
      if (Array.isArray(parsed.dailyClosings)) {
        parsed.dailyClosings = parsed.dailyClosings.map((dc) => ({
          ...dc,
          remarks: dc.remarks
            ? dc.remarks
                .replaceAll('Rajesh Kulkarni', 'Sameer Bhaiya')
                .replaceAll('Priya Deshmukh', 'Arbaz')
                .replaceAll('Amit Patil', 'Shubham')
            : dc.remarks,
        }))
      }

      return parsed
    } catch {
      return null
    }
  },
  save(state: ERPState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota errors gracefully in demo mode
    }
  },
  clear(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore
    }
  },
}
