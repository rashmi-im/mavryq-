import { Settings as SettingsIcon } from 'lucide-react'
import { ComingSoon } from './ComingSoon'

export function Settings() {
  return (
    <ComingSoon
      icon={SettingsIcon}
      milestone="Milestone 2"
      title="Account & workspace settings"
      description="Profile details, notification preferences, and workspace configuration. Arrives with the authentication milestone."
    />
  )
}
