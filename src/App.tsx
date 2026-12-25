import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { ToastViewport } from './components/ui/Toast'
import { ERPProvider } from './context/ERPContext'

// Route-level code splitting for fast initial load & smooth navigation
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const CustomersPage = lazy(() => import('./pages/CustomersPage').then((m) => ({ default: m.CustomersPage })))
const DocumentVaultPage = lazy(() => import('./pages/DocumentVaultPage').then((m) => ({ default: m.DocumentVaultPage })))
const ServicesPage = lazy(() => import('./pages/ServicesPage').then((m) => ({ default: m.ServicesPage })))
const NewApplicationPage = lazy(() => import('./pages/NewApplicationPage').then((m) => ({ default: m.NewApplicationPage })))
const ApplicationsPage = lazy(() => import('./pages/ApplicationsPage').then((m) => ({ default: m.ApplicationsPage })))
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })))
const CashBookPage = lazy(() => import('./pages/CashBookPage').then((m) => ({ default: m.CashBookPage })))
const UpiReconciliationPage = lazy(() => import('./pages/UpiReconciliationPage').then((m) => ({ default: m.UpiReconciliationPage })))
const ExpensesPage = lazy(() => import('./pages/ExpensesPage').then((m) => ({ default: m.ExpensesPage })))
const PendingDuesPage = lazy(() => import('./pages/PendingDuesPage').then((m) => ({ default: m.PendingDuesPage })))
const ReceiptsPage = lazy(() => import('./pages/ReceiptsPage').then((m) => ({ default: m.ReceiptsPage })))
const DailyClosingPage = lazy(() => import('./pages/DailyClosingPage').then((m) => ({ default: m.DailyClosingPage })))
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))
const EmployeesPage = lazy(() => import('./pages/EmployeesPage').then((m) => ({ default: m.EmployeesPage })))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })))
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))

function PageFallback() {
  return (
    <div className="space-y-4 py-4">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-slate-200/80" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl bg-slate-200/70" />
    </div>
  )
}

export function App() {
  return (
    <ERPProvider>
      <BrowserRouter>
        <AppShell>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/vault" element={<DocumentVaultPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/applications/new" element={<NewApplicationPage />} />
              <Route path="/applications" element={<ApplicationsPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/cash-book" element={<CashBookPage />} />
              <Route path="/upi-reconciliation" element={<UpiReconciliationPage />} />
              <Route path="/expenses" element={<ExpensesPage />} />
              <Route path="/dues" element={<PendingDuesPage />} />
              <Route path="/receipts" element={<ReceiptsPage />} />
              <Route path="/daily-closing" element={<DailyClosingPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/employees" element={<EmployeesPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/audit-logs" element={<AuditLogsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </AppShell>
        <ToastViewport />
      </BrowserRouter>
    </ERPProvider>
  )
}

export default App
