# PROJ-1 Aufgaben

> Erzeugt von `/tasks` aus `spec.md` + `design.md`. Der geordnete, nachvollziehbare Bauplan: die Brücke zwischen Vertrag (WAS) und Bau (WIE).
> `[P]` = parallelisierbar: Die Dateien der Aufgabe überschneiden sich mit keiner anderen `[P]`-Aufgabe derselben Ebene, `/build` kann sie an einen eigenen Subagenten geben.
> Ebenen laufen **nacheinander** (jede ist eine Schranke). Aufgaben **innerhalb** einer Ebene laufen parallel, wo `[P]` steht. Jede Aufgabe nennt die AC-IDs aus `spec.md`, die sie erfüllt: die Kette AC → Aufgabe → Test.
> `[user]` = eine Einstellung oder Handlung, die nur der Nutzer machen kann: `where:` statt `files:`, nie `[P]`, wird vom Nutzer abgehakt. `/build` übergibt sie nur.
> Owner: `/tasks` legt diese Datei an, `/build` hakt ab, außer bei `[user]`-Aufgaben.
> Kein Statusfeld hier. Der Status steht nur in `features/INDEX.md`.

## Ebene 1 — Datenbank und Grundlagen

- [x] T1 [P]  Supabase-Projektordner anlegen und Migration `profiles`: Tabelle, Profil-Trigger `handle_new_user`, RLS (nur eigenes Profil lesen/ändern)  · files: supabase/config.jsonc (CLI erzeugt .jsonc statt .toml), supabase/migrations/20261220000001_profiles.sql  · → AC-6, AC-16, AC-17
- [x] T2 [P]  Migration Bremse: Tabelle `auth_throttle` (RLS an, keine Regel), Funktionen `throttle_check`, `throttle_record_failure`, `hook_signup_throttle`, stündlicher pg_cron-Aufräumjob  · files: supabase/migrations/20261220000002_auth_throttle.sql  · → AC-9, AC-10, AC-21
- [x] T3 [P]  Migration `delete_own_account` (nur das eigene Konto, nur angemeldet)  · files: supabase/migrations/20261220000003_delete_own_account.sql  · → AC-18, AC-22, EC-5
- [x] T4 [P]  Prüfregeln (Registrierung, Anmeldung, E-Mail normalisieren) und Ergebnis-Codes mit deutschen Meldungen, samt Tests  · files: src/features/auth/auth.schema.ts, src/features/auth/auth.schema.test.ts, src/features/auth/auth.rules.ts, src/features/auth/auth.rules.test.ts  · → AC-2, AC-3, AC-4, AC-8, EC-4
- [x] T5 [P]  App-weites Design: Farb-Tokens, Radius und Schrift aus `docs/design-system.md`, `lang="de"`, dunkler Modus nach System, Toast-Ausgabe  · files: src/app/globals.css, src/app/layout.tsx, src/components/theme-provider.tsx  · → AC-1, AC-7
- [ ] T6 [user]  E-Mail-Bestätigung ausschalten  · where: Supabase → Authentication → Sign In / Providers → Email → „Confirm email“ = aus  · → AC-1
- [ ] T7 [user]  Mindestlänge Passwort setzen  · where: Supabase → Authentication → Sign In / Providers → Email → „Minimum password length“ = 8  · → AC-2
- [ ] T8 [user]  Migrationen in die Supabase-Datenbank übertragen (fragt nach dem Datenbank-Passwort)  · where: Terminal im Projektordner → `npx supabase db push --remote` (ohne `--remote` zielt die CLI auf einen lokalen Docker-Stack)  · → AC-6, AC-9, AC-10, AC-16, AC-17, AC-18, AC-21
- [ ] T9 [user]  Registrierungsbremse aktivieren (erst nach T8)  · where: Supabase → Authentication → Hooks → „Before User Created“ → Postgres → Funktion `public.hook_signup_throttle`  · → AC-10

## Ebene 2 — Server-Grundlagen

- [x] T10 [P]  Torwache und Sitzungs-Auffrischung: geschützte Pfade → `/anmelden`, Auth-Seiten mit Nutzer → `/`, `/datenschutz` immer frei  · files: src/lib/supabase/proxy.ts, src/proxy.ts  · → AC-11, AC-12, AC-13, EC-3, EC-6
- [x] T11 [P]  Datenzugriff (`server-only`): aktueller Nutzer beim Auth-Server, Bremse prüfen/zählen/zurücksetzen, eigenes Konto löschen, Netzwerkfehler → `dienst_nicht_erreichbar`, samt Tests  · files: src/features/auth/auth.data.ts, src/features/auth/auth.data.test.ts  · → AC-9, AC-18, EC-2, EC-3

## Ebene 3 — Server Actions

- [x] T12  Server Actions `registrieren`, `anmelden`, `abmelden`, `kontoLoeschen` (Schema erneut prüfen, Bremse vor der Passwortprüfung, Weiterleitungen), samt Tests  · files: src/features/auth/auth.actions.ts, src/features/auth/auth.actions.test.ts  · → AC-1, AC-5, AC-7, AC-8, AC-9, AC-10, AC-14, AC-18, EC-1, EC-2, EC-5

## Ebene 4 — Oberfläche

- [x] T13 [P]  Anmeldeseite mit zentrierter Karte und Hinweisbox (gelöscht / abgelaufen)  · files: src/app/(auth)/layout.tsx, src/app/(auth)/anmelden/page.tsx, src/features/auth/components/login-form.tsx, src/features/auth/components/auth-notice.tsx  · → AC-7, AC-8, AC-9, AC-12, EC-2, EC-3
- [x] T14 [P]  Registrierungsseite mit Feldmeldungen, Link zur Anmeldung bei vergebener E-Mail, deaktiviertem Button während des Sendens  · files: src/app/(auth)/registrieren/page.tsx, src/features/auth/components/signup-form.tsx  · → AC-1, AC-2, AC-3, AC-4, AC-5, AC-10, EC-1, EC-2
- [x] T15 [P]  Geschützter Bereich: Layout mit Nutzerprüfung, Platzhalter-Startseite mit Link „Einstellungen“ und Abmelden-Knopf. Die alte Startseite entfällt.  · files: src/app/(app)/layout.tsx, src/app/(app)/page.tsx, src/features/auth/components/logout-button.tsx, src/app/page.tsx (löschen)  · → AC-11, AC-14, AC-15
- [x] T16 [P]  Einstellungen mit Abschnitt „Konto“, Bestätigungsdialog und Fehlermeldung bei Abbruch  · files: src/app/(app)/einstellungen/page.tsx, src/features/auth/components/delete-account-section.tsx  · → AC-18, AC-19, EC-5
- [x] T17 [P]  Datenschutzseite (welche Daten, wozu, bei wem, Konto selbst löschen)  · files: src/app/datenschutz/page.tsx  · → AC-20

## Parallelisierung

- **Ebenen sind Schranken.** Eine Ebene startet erst, wenn die vorige vollständig integriert und gegen ihre AC-IDs geprüft ist: Datenbank (E1) → Server (E2, E3) → Oberfläche (E4).
- **`[P]` verlangt getrennte Dateien.** Keine zwei `[P]`-Aufgaben einer Ebene nennen denselben Pfad.
- **`[user]`-Aufgaben werden nie gebaut.** T6 und T7 gehen sofort. T8 kommt, sobald T1–T3 geschrieben sind. T9 folgt nach T8. Die Kästchen bleiben offen, bis der Nutzer sie abhakt.
- **Abdeckung:** AC-1 bis AC-22 und EC-1 bis EC-6 hängen jeweils an mindestens einer Aufgabe. AC-22 deckt T3 ab, zusammen mit dem Supabase-Verhalten (gelöschtes Konto, freie E-Mail). Nachgewiesen wird es in `/qa`.
