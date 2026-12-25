import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useERP } from '../../context/ERPContext'

export function ToastViewport() {
  const { toasts, dismissToast } = useERP()
  if (toasts.length === 0) return null

  return (
    <div
      className="no-print pointer-events-none fixed right-4 bottom-4 z-[999] flex w-[min(92vw,24rem)] flex-col gap-2"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
          ) : t.type === 'error' ? (
            <XCircle className="h-4.5 w-4.5 text-rose-600" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="h-4.5 w-4.5 text-amber-600" />
          ) : (
            <Info className="h-4.5 w-4.5 text-blue-600" />
          )
        const border =
          t.type === 'success'
            ? 'border-emerald-200 bg-white'
            : t.type === 'error'
              ? 'border-rose-200 bg-white'
              : t.type === 'warning'
                ? 'border-amber-200 bg-white'
                : 'border-blue-200 bg-white'
        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={`animate-toast pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${border}`}
          >
            <div className="mt-0.5 shrink-0">{icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">{t.title}</p>
              {t.description && <p className="mt-0.5 text-xs text-slate-500">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
