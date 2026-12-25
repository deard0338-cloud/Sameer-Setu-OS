import type { ReactNode } from 'react'

interface StatCardProps {
  label: string
  value: string | number
  sublabel?: string
  icon?: ReactNode
  accent?: 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'slate'
  onClick?: () => void
}

const ACCENT_ICON: Record<NonNullable<StatCardProps['accent']>, string> = {
  blue: 'bg-blue-50 text-blue-600 ring-blue-100',
  emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  rose: 'bg-rose-50 text-rose-600 ring-rose-100',
  violet: 'bg-violet-50 text-violet-600 ring-violet-100',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
}

export function StatCard({ label, value, sublabel, icon, accent = 'blue', onClick }: StatCardProps) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group flex w-full flex-col rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition sm:p-5 ${
        onClick ? 'cursor-pointer hover:border-blue-300 hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
        {icon && (
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ${ACCENT_ICON[accent]}`}>
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-[1.625rem]">
        {value}
      </div>
      {sublabel && <div className="mt-1.5 text-xs text-slate-500">{sublabel}</div>}
    </Tag>
  )
}
