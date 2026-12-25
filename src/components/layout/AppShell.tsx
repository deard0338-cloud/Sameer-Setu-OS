import {
  AlertCircle,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileCheck2,
  FilePlus2,
  FileText,
  FolderLock,
  History,
  LayoutDashboard,
  Menu,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useERP } from '../../context/ERPContext'
import { formatINR, getInitials } from '../../lib/format'
import { calcTotalPendingDues } from '../../services/erpCalculations'
import { Modal } from '../ui/Modal'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
  badge?: number
}

interface NavGroup {
  title: string
  items: NavItem[]
}

export function AppShell({ children }: { children: ReactNode }) {
  const { state, activeEmployee, setActiveEmployeeId } = useERP()
  const [collapsed, setCollapsed] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const drawerRef = useRef<HTMLDialogElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLElement>(null)
  const location = useLocation()
  const navigate = useNavigate()

  const unreadCount = useMemo(() => state.notifications.filter((n) => !n.read).length, [state.notifications])
  const duesCount = useMemo(() => calcTotalPendingDues(state).count, [state])
  const unmatchedUpi = useMemo(
    () => state.upiSettlements.filter((u) => u.status !== 'Matched').length,
    [state.upiSettlements],
  )

  const navGroups: NavGroup[] = useMemo(
    () => [
      {
        title: 'Overview',
        items: [{ to: '/', label: 'Dashboard', icon: <LayoutDashboard className="h-4.5 w-4.5" /> }],
      },
      {
        title: 'Operations',
        items: [
          { to: '/customers', label: 'Customers', icon: <Users className="h-4.5 w-4.5" /> },
          { to: '/vault', label: 'Document Vault', icon: <FolderLock className="h-4.5 w-4.5" /> },
          { to: '/services', label: 'Services', icon: <Briefcase className="h-4.5 w-4.5" /> },
          { to: '/applications/new', label: 'New Application', icon: <FilePlus2 className="h-4.5 w-4.5" /> },
          { to: '/applications', label: 'Application Tracking', icon: <FileCheck2 className="h-4.5 w-4.5" /> },
        ],
      },
      {
        title: 'Finance & Accounts',
        items: [
          { to: '/payments', label: 'Payments', icon: <CreditCard className="h-4.5 w-4.5" /> },
          { to: '/cash-book', label: 'Cash Book', icon: <BookOpen className="h-4.5 w-4.5" /> },
          { to: '/upi-reconciliation', label: 'UPI Reconciliation', icon: <Smartphone className="h-4.5 w-4.5" />, badge: unmatchedUpi || undefined },
          { to: '/expenses', label: 'Expenses', icon: <Wallet className="h-4.5 w-4.5" /> },
          { to: '/dues', label: 'Pending Dues', icon: <AlertCircle className="h-4.5 w-4.5" />, badge: duesCount || undefined },
          { to: '/receipts', label: 'Receipts', icon: <Receipt className="h-4.5 w-4.5" /> },
          { to: '/daily-closing', label: 'Daily Closing', icon: <CheckSquare className="h-4.5 w-4.5" /> },
        ],
      },
      {
        title: 'Insights & Admin',
        items: [
          { to: '/reports', label: 'Reports', icon: <BarChart3 className="h-4.5 w-4.5" /> },
          { to: '/employees', label: 'Employees', icon: <UserCog className="h-4.5 w-4.5" /> },
          { to: '/notifications', label: 'Notifications', icon: <Bell className="h-4.5 w-4.5" />, badge: unreadCount || undefined },
          { to: '/audit-logs', label: 'Audit Logs', icon: <History className="h-4.5 w-4.5" /> },
          { to: '/settings', label: 'Settings', icon: <Settings className="h-4.5 w-4.5" /> },
        ],
      },
    ],
    [unmatchedUpi, duesCount, unreadCount],
  )

  // Ctrl+K / Cmd+K quick search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Native <dialog> mobile navigation drawer lifecycle
  const openMobileDrawer = async () => {
    const drawer = drawerRef.current
    const scroller = scrollerRef.current
    if (!drawer || !scroller) return
    if (!drawer.open) drawer.showModal()
    setMobileMenuOpen(true)
    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' as ScrollBehavior })
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' })
  }

  const closeMobileDrawer = () => {
    const scroller = scrollerRef.current
    const drawer = drawerRef.current
    if (!scroller || !drawer) return
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' })
    window.setTimeout(() => {
      if (drawer.open) drawer.close()
      setMobileMenuOpen(false)
    }, 240)
  }

  useEffect(() => {
    const drawer = drawerRef.current
    const sheet = sheetRef.current
    if (!drawer || !sheet) return
    const threshold = 1 / Math.max(window.innerWidth, 1)
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1)
        if (!entry) return
        if (entry.intersectionRatio < threshold && drawer.open) {
          drawer.close()
          setMobileMenuOpen(false)
        }
      },
      { root: drawer, threshold: [threshold, 1] },
    )
    obs.observe(sheet)

    // Backdrop fade fallback when scroll-driven animations aren't supported
    const scroller = scrollerRef.current
    const onScroll = () => {
      if (!scroller || !sheet) return
      const ratio = 1 - scroller.scrollLeft / Math.max(sheet.offsetWidth, 1)
      drawer.style.setProperty('--drawer-backdrop', String(Math.max(0, Math.min(1, ratio))))
    }
    if (!CSS.supports('animation-timeline: scroll()') && scroller) {
      scroller.addEventListener('scroll', onScroll, { passive: true })
    }
    return () => {
      obs.disconnect()
      scroller?.removeEventListener('scroll', onScroll)
    }
  }, [])

  // Close mobile drawer on route change
  useEffect(() => {
    if (drawerRef.current?.open) {
      drawerRef.current.close()
      setMobileMenuOpen(false)
    }
  }, [location.pathname])

  // Global quick search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) {
      return {
        customers: state.customers.slice(0, 3),
        apps: state.applications.slice(0, 3),
        services: state.services.slice(0, 3),
        payments: state.payments.slice(0, 2),
      }
    }
    return {
      customers: state.customers
        .filter((c) => c.fullName.toLowerCase().includes(q) || c.mobile.includes(q) || c.customerCode.toLowerCase().includes(q))
        .slice(0, 5),
      apps: state.applications
        .filter((a) => {
          const cust = state.customers.find((c) => c.id === a.customerId)
          const svc = state.services.find((s) => s.id === a.serviceId)
          return (
            a.appNumber.toLowerCase().includes(q) ||
            (a.govtAckNumber ?? '').toLowerCase().includes(q) ||
            (cust?.fullName ?? '').toLowerCase().includes(q) ||
            (svc?.name ?? '').toLowerCase().includes(q)
          )
        })
        .slice(0, 5),
      services: state.services
        .filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
        .slice(0, 4),
      payments: state.payments
        .filter((p) => p.receiptNumber.toLowerCase().includes(q) || (p.utrReference ?? '').toLowerCase().includes(q))
        .slice(0, 4),
    }
  }, [searchQuery, state])

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav aria-label="Primary navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
      {navGroups.map((group) => (
        <div key={group.title}>
          {!isCollapsed && (
            <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              {group.title}
            </div>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/' || item.to === '/applications'}
                  title={isCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-950/30'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    } ${isCollapsed ? 'justify-center px-0' : ''}`
                  }
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                  {!isCollapsed && item.badge !== undefined && (
                    <span className="ml-auto rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 tabular-nums">
                      {item.badge}
                    </span>
                  )}
                  {isCollapsed && item.badge !== undefined && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-amber-400" />
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )

  return (
    <div className="flex min-h-dvh w-full bg-slate-50">
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`no-print sticky top-0 hidden h-dvh shrink-0 flex-col bg-slate-900 text-slate-100 transition-[width] duration-200 lg:flex ${
          collapsed ? 'w-[72px]' : 'w-[258px]'
        }`}
      >
        <div className={`flex h-16 items-center border-b border-slate-800 px-3.5 ${collapsed ? 'justify-center' : 'justify-between'}`}>
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 font-black text-white shadow-inner">
              S
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold tracking-tight text-white">SETU SMART ERP</div>
                <div className="truncate text-[10px] font-medium text-blue-300">Phase 1 • Local Mode</div>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {renderNavLinks(collapsed)}

        <div className="border-t border-slate-800 p-3">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="flex w-full items-center justify-center rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="rounded-xl bg-slate-800/80 p-2.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Offline Frontend Ready</span>
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                Supabase (Phase 2) & n8n (Phase 3) not connected. Data saved locally in browser.
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Native <dialog> Navigation Drawer */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        className="nav-drawer no-print lg:hidden"
        aria-label="Navigation menu"
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
            closeMobileDrawer()
          }
        }}
        onCancel={(e) => {
          if (e.cancelable) {
            e.preventDefault()
            closeMobileDrawer()
          }
        }}
      >
        <div ref={scrollerRef} className="nav-drawer-scroller">
          <aside ref={sheetRef} className="nav-drawer-sheet">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 font-black text-white">S</div>
                <div>
                  <div className="text-sm font-bold text-white">SETU SMART ERP</div>
                  <div className="text-[10px] text-blue-300">{state.settings.centerName}</div>
                </div>
              </div>
              <button
                type="button"
                autoFocus
                onClick={closeMobileDrawer}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(false)}
          </aside>
        </div>
      </dialog>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Topbar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={openMobileDrawer}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-full max-w-[16rem] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-left text-xs text-slate-500 transition hover:border-slate-300 hover:bg-white sm:w-64 md:w-80"
            >
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate">Search customers, apps, UTR...</span>
              <kbd className="ml-auto hidden shrink-0 whitespace-nowrap rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 sm:inline">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <NavLink
              to="/applications/new"
              className="hidden items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 sm:inline-flex"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>New Application</span>
            </NavLink>

            <NavLink
              to="/notifications"
              aria-label="Notifications"
              className="relative rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </NavLink>

            {/* Demo Employee Switcher — Not real authentication */}
            <div className="flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: activeEmployee?.avatarColor ?? '#1d4ed8' }}
              >
                {getInitials(activeEmployee?.fullName ?? 'SK')}
              </div>
              <div className="hidden md:block">
                <label htmlFor="active-emp-switcher" className="sr-only">
                  Switch demo staff view (not real authentication)
                </label>
                <select
                  id="active-emp-switcher"
                  value={state.activeEmployeeId}
                  onChange={(e) => setActiveEmployeeId(e.target.value)}
                  className="cursor-pointer rounded border-0 bg-transparent pr-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {state.employees
                    .filter((e) => e.active)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName}
                      </option>
                    ))}
                </select>
                <div className="flex items-center gap-1 px-0.5 text-[10px] text-slate-500">
                  <span>{activeEmployee?.role}</span>
                  <span className="rounded bg-amber-100 px-1 py-0.2 font-bold text-amber-800">DEMO</span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 sm:py-6">{children}</main>
      </div>

      {/* Global Quick Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false)
          setSearchQuery('')
        }}
        title="Quick Search"
        subtitle="Jump directly to customers, applications, services, or payment receipts."
        size="md"
      >
        <div className="space-y-4">
          <search>
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type name, mobile, SETU-2026-..., service, receipt or UTR..."
              className="erp-input"
            />
          </search>

          {searchResults.customers.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Customers</div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {searchResults.customers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false)
                      navigate('/customers', { state: { openCustomerId: c.id } })
                    }}
                    className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-blue-50/70"
                  >
                    <div>
                      <div className="font-medium text-slate-900">{c.fullName}</div>
                      <div className="text-xs text-slate-500">{c.customerCode} • {c.mobile}</div>
                    </div>
                    <Users className="h-4 w-4 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchResults.apps.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Applications</div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {searchResults.apps.map((a) => {
                  const cust = state.customers.find((c) => c.id === a.customerId)
                  const svc = state.services.find((s) => s.id === a.serviceId)
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false)
                        navigate('/applications', { state: { openAppId: a.id } })
                      }}
                      className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-blue-50/70"
                    >
                      <div>
                        <div className="font-medium text-slate-900 tabular-nums">
                          {a.appNumber} — {svc?.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {cust?.fullName} • {a.status}
                        </div>
                      </div>
                      <FileText className="h-4 w-4 text-slate-400" />
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {searchResults.services.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Services</div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {searchResults.services.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false)
                      navigate('/applications/new', { state: { serviceId: s.id } })
                    }}
                    className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-blue-50/70"
                  >
                    <div>
                      <div className="font-medium text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">
                        {s.category} • Govt {formatINR(s.govtFee)} + Service {formatINR(s.serviceCharge)}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-blue-600">Start →</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchResults.payments.length > 0 && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Payments & Receipts</div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {searchResults.payments.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false)
                      navigate('/payments')
                    }}
                    className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-blue-50/70"
                  >
                    <div>
                      <div className="font-medium text-slate-900 tabular-nums">{p.receiptNumber}</div>
                      <div className="text-xs text-slate-500">
                        {p.mode} {p.utrReference ? `• UTR ${p.utrReference}` : ''}
                      </div>
                    </div>
                    <span className="text-sm font-bold text-slate-900 tabular-nums">{formatINR(p.amount)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}
