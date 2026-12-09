import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

export type KpiTone = 'default' | 'warning' | 'info' | 'success' | 'danger'

interface KpiCardProps {
  label: string
  value: string
  hint?: string
  to?: string
  tone?: KpiTone
  icon?: ReactNode
  kpiId?: string
  accent?: boolean
}

export function KpiCard({
  label,
  value,
  hint,
  to,
  tone = 'default',
  icon,
  kpiId,
  accent = false,
}: KpiCardProps) {
  const className = [
    'mz-kpi',
    `mz-kpi--${tone}`,
    to ? 'mz-kpi--link' : '',
    icon ? 'mz-kpi--has-icon' : '',
    accent ? 'mz-kpi--accent' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const body = (
    <>
      <div className="mz-kpi__body">
        <div className="mz-kpi__top">
          <div className="mz-kpi__top-main">
            {icon ? <span className="mz-kpi__icon">{icon}</span> : null}
            <div className="mz-kpi__label">{label}</div>
          </div>
          {kpiId ? <span className="mz-kpi__id">{kpiId}</span> : null}
        </div>
        <div className="mz-kpi__value">{value}</div>
        <div className="mz-kpi__hint">{hint ?? ' '}</div>
      </div>
      <div className="mz-kpi__perforation" aria-hidden="true" />
      <div className="mz-kpi__stub" aria-hidden="true" />
    </>
  )

  if (to) {
    return (
      <Link className={className} to={to}>
        {body}
      </Link>
    )
  }

  return <article className={className}>{body}</article>
}
