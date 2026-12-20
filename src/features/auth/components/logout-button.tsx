import { LogOutIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { abmelden } from '../auth.actions'

/** Sign-out as a POST form (AC-14). Reused by the header in PROJ-3. */
export function LogoutButton() {
  return (
    <form action={abmelden}>
      <Button type="submit" variant="ghost" className="h-10">
        <LogOutIcon aria-hidden />
        Abmelden
      </Button>
    </form>
  )
}
