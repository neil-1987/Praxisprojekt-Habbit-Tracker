import { InfoIcon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { NOTICE_MESSAGES, noticeReason } from '../auth.rules'

/** Notice box on the login page for ?grund=geloescht|abgelaufen (AC-18, EC-3). Unknown values show nothing. */
export function AuthNotice({ grund }: { grund: string | string[] | undefined }) {
  const reason = noticeReason(grund)
  if (!reason) return null
  return (
    <Alert role="status" className="border-primary/30 bg-primary-subtle">
      <InfoIcon aria-hidden />
      <AlertDescription className="text-foreground">{NOTICE_MESSAGES[reason]}</AlertDescription>
    </Alert>
  )
}
