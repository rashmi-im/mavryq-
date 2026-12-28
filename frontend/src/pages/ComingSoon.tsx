import type { LucideIcon } from 'lucide-react'
import './ComingSoon.css'

interface ComingSoonProps {
  title: string
  description: string
  milestone: string
  icon: LucideIcon
}

/**
 * Shared placeholder for sections whose real implementation is scoped to a
 * later milestone. Keeps every sidebar route live and navigable in this
 * milestone without faking data or functionality that doesn't exist yet.
 */
export function ComingSoon({ title, description, milestone, icon: Icon }: ComingSoonProps) {
  return (
    <div className="coming-soon">
      <div className="coming-soon__icon">
        <Icon size={22} strokeWidth={1.5} />
      </div>
      <p className="eyebrow">{milestone}</p>
      <h2>{title}</h2>
      <p className="coming-soon__desc">{description}</p>
    </div>
  )
}
