import { BellRing } from 'lucide-react'
import { ComingSoon } from './ComingSoon'

export function Reminders() {
  return (
    <ComingSoon
      icon={BellRing}
      milestone="Milestone 4"
      title="Automated reminders"
      description="Email reminders for overdue and upcoming tasks, configurable per user. Ships with the automation milestone."
    />
  )
}
