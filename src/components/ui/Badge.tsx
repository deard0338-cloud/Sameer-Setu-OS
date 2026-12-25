import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  PauseCircle,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  XCircle,
} from 'lucide-react'
import type { ReactNode } from 'react'

export type BadgeTone = 'slate' | 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'indigo' | 'teal'

const TONE_MAP: Record<BadgeTone, string> = {
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
}

export function Badge({
  children,
  tone = 'slate',
  icon,
  className = '',
}: {
  children: ReactNode
  tone?: BadgeTone
  icon?: ReactNode
  className?: string
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_MAP[tone]} ${className}`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </span>
  )
}

export function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'Delivered':
    case 'Verified':
    case 'Matched':
    case 'Closed':
    case 'Active':
      return (
        <Badge tone="emerald" icon={<CheckCircle2 className="h-3 w-3" />}>
          {status}
        </Badge>
      )
    case 'Ready':
      return (
        <Badge tone="teal" icon={<Sparkles className="h-3 w-3" />}>
          {status}
        </Badge>
      )
    case 'Submitted':
      return (
        <Badge tone="blue" icon={<Send className="h-3 w-3" />}>
          {status}
        </Badge>
      )
    case 'In Process':
    case 'Partial':
      return (
        <Badge tone="indigo" icon={<Clock className="h-3 w-3" />}>
          {status}
        </Badge>
      )
    case 'New':
      return <Badge tone="violet">{status}</Badge>
    case 'Docs Pending':
    case 'Pending Verification':
    case 'Pending':
    case 'Unmatched':
    case 'Closed with Variance':
      return (
        <Badge tone="amber" icon={<AlertTriangle className="h-3 w-3" />}>
          {status}
        </Badge>
      )
    case 'On Hold':
      return (
        <Badge tone="slate" icon={<PauseCircle className="h-3 w-3" />}>
          {status}
        </Badge>
      )
    case 'Rejected':
    case 'Expired':
    case 'Disputed':
    case 'Inactive':
      return (
        <Badge tone="rose" icon={<XCircle className="h-3 w-3" />}>
          {status}
        </Badge>
      )
    case 'Reversal':
      return (
        <Badge tone="rose" icon={<RotateCcw className="h-3 w-3" />}>
          {status}
        </Badge>
      )
    case 'Adjustment':
      return (
        <Badge tone="amber" icon={<AlertCircle className="h-3 w-3" />}>
          {status}
        </Badge>
      )
    default:
      return <Badge tone="slate">{status}</Badge>
  }
}

export function PaymentModeBadge({ mode }: { mode: string }) {
  if (mode === 'Cash') {
    return (
      <Badge tone="emerald" icon={<Banknote className="h-3 w-3" />}>
        Cash
      </Badge>
    )
  }
  if (mode === 'Google Pay') {
    return (
      <Badge tone="blue" icon={<Smartphone className="h-3 w-3" />}>
        Google Pay
      </Badge>
    )
  }
  if (mode === 'PhonePe') {
    return (
      <Badge tone="violet" icon={<Smartphone className="h-3 w-3" />}>
        PhonePe
      </Badge>
    )
  }
  if (mode === 'Bank Transfer') {
    return <Badge tone="indigo">Bank Transfer</Badge>
  }
  return (
    <Badge tone="teal" icon={<Smartphone className="h-3 w-3" />}>
      {mode}
    </Badge>
  )
}
