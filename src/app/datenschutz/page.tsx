import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeftIcon } from 'lucide-react'

export const metadata: Metadata = { title: 'Datenschutz · Habit-Tracker' }

/** Short privacy notice (AC-20). Content mirrors docs/privacy.md. */
export default function DatenschutzPage() {
  return (
    <main className="mx-auto w-full max-w-[720px] space-y-6 px-4 py-8">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" aria-hidden />
        Zurück
      </Link>

      <h1 className="text-3xl font-semibold tracking-tight">Datenschutz</h1>
      <p>
        Habit-Tracker ist ein Praxisprojekt. Hier steht kurz, welche Daten die App speichert, wozu und bei wem.
      </p>

      <section className="space-y-2">
        <h2 className="text-2xl font-semibold">Welche Daten wir speichern</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <strong>Deine E-Mail-Adresse</strong> und dein <strong>Passwort</strong> – das Passwort nur als Hash, also
            nicht im Klartext.
          </li>
          <li>
            <strong>Anmeldedaten</strong>: Zeitpunkte deiner Anmeldungen und die IP-Adresse, von der aus du dich anmeldest.
          </li>
          <li>
            <strong>Deine Gewohnheiten</strong> und an welchen Tagen du sie erledigt hast.
          </li>
          <li>
            <strong>Deinen Wohnort</strong> als Ort mit Koordinaten der Ortsmitte – freiwillig, nur wenn du ihn für das
            Wetter festlegst. Du kannst ihn jederzeit unter <em>Einstellungen → Wohnort</em> wieder entfernen.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-2xl font-semibold">Wozu</h2>
        <p>
          Damit du ein Konto hast, deine Gewohnheiten nur für dich sichtbar sind und dir das Wetter an deinem Wohnort
          angezeigt werden kann. Zum Schutz deines Kontos merkt sich die App außerdem fehlgeschlagene Anmeldeversuche und
          Registrierungen – höchstens 24 Stunden lang.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-2xl font-semibold">Bei wem</h2>
        <p>
          Alle Daten liegen bei <strong>Supabase</strong> (Datenbank und Anmeldung) auf Servern in der EU, in Frankfurt.
          Das Wetter und die Ortssuche kommen von Open-Meteo. Dorthin gehen nur dein Suchbegriff bzw. die Koordinaten
          deines Wohnorts – nicht deine E-Mail-Adresse und keine Kennung von dir. Die Anfragen stellt der Server der App,
          nicht dein Browser.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-2xl font-semibold">Konto löschen</h2>
        <p>
          Du kannst dein Konto jederzeit selbst löschen: unter <em>Einstellungen → Konto löschen</em>. Dann werden dein Konto,
          dein Profil, alle Gewohnheiten und Erledigungen sofort und vollständig gelöscht.
        </p>
      </section>
    </main>
  )
}
