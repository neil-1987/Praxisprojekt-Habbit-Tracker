# QA-Prüfbericht – PROJ-1 Registrierung & Login

**Geprüft:** 2026-12-20 (Nachprüfung nach `/build`-Fehlerbehebung; Erstprüfung am selben Tag)
**App-URL:** http://localhost:3000 (Dev-Server, `npm run dev`). Backend: das Supabase-Cloud-Projekt in eu-central-1, das zugleich Test- und einzige Umgebung ist.
**Prüfer:** QA Engineer (KI). Drei unabhängige Prüf-Lanes, die den Build nicht kannten (Abnahme, Sicherheit, Regression), zusammengeführt von einem Owner. Dazu ein RLS-Prüfskript, das der Nutzer selbst gestartet hat.
**Umfang:** **Nachprüfung (Re-Verifikation).** Grundlage ist der Diff seit dem Commit des Erstberichts:
`git diff --stat 4451cc9..HEAD` → 15 Dateien, davon produktiv geändert:
- `next.config.ts`
- `src/features/auth/auth.actions.ts`
- `src/features/auth/auth.data.ts`
- `src/features/auth/auth.rules.ts`
- `src/features/auth/auth.schema.ts`
- `src/features/auth/components/login-form.tsx`
- `src/features/auth/components/signup-form.tsx`
- `supabase/migrations/20261220000004_atomic_throttle.sql`

Nicht geändert: `src/proxy.ts`, `src/lib/**`, `src/app/**` (`git diff --stat 4451cc9..HEAD -- src/proxy.ts src/lib/ src/app/` → leer). Weil der Diff Auth und eine Migration berührt, liefen alle drei Lanes in voller Breite.
**Testlauf:** `npm test` einmal vor den Lanes: 6 Dateien, 51 Tests bestanden, 0 fehlgeschlagen.

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft festgestellt · `[!] NICHT GEPRÜFT` in diesem Lauf nicht prüfbar (mit Grund) · **„übernommen“** = Ergebnis der Erstprüfung vom 2026-12-20, in diesem Lauf nicht erneut geprüft, weil der Diff die zuständigen Dateien nicht berührt.
>
> Die Lanes haben Server Actions so aufgerufen wie der Browser (`Next-Action`-Header, Action-ID aus dem Bundle). Die Sicherheits-Lane hat keine Konten angelegt. Das RLS-Skript (`scripts/qa-rls-check.mjs`) hat der Nutzer am 2026-12-20 mit `node --env-file=.env.local scripts/qa-rls-check.mjs` gestartet. Es legt Testkonten `qa-rls-…@example.com` an, löscht sie am Ende wieder und gibt keine Schlüssel aus. **Ergebnis laut Nutzer: 14 von 14 bestanden.** Die Ausgabe hat der Prüfer nicht selbst gesehen.

## Akzeptanzkriterien

### Registrierung

#### AC-1: Registrierung mit gültigen Daten meldet direkt an
- [x] Eine frische Registrierung ergibt `x-action-redirect: /` und ein Sitzungs-Cookie. Der Registrierungs-Hook (jetzt mit atomarem `throttle_hit`) lässt legitime Registrierungen durch. Beleg: Lane Abnahme, `auth.actions.ts`.

#### AC-2: Passwort kürzer als 8 Zeichen (und neu: Obergrenze 72 Byte)
- [x] `1234567` → Feldfehler „mindestens 8 Zeichen“. Ein Passwort mit 73 Byte → Feldfehler „höchstens 72 Zeichen“, ohne Supabase-Aufruf. Beleg: Lane Abnahme (Server-Probe), `auth.schema.ts:25-26`, `auth.schema.test.ts`.
- [ ] **BUG-12:** Die Meldung sagt „Zeichen“, gemessen werden aber Bytes. Mit Umlauten scheitert ein Passwort schon unter 72 Zeichen (40×„ü“ = 80 Byte → abgelehnt).
- [!] Die Darstellung am Feld im Browser ist NICHT GEPRÜFT (kein Browser).

#### AC-3: Passwort und Wiederholung stimmen nicht überein
- [x] Feldfehler „Die Passwörter stimmen nicht überein.“ Beleg: Lane Abnahme.

#### AC-4: Leere Felder oder ungültige E-Mail
- [x] Je eine Meldung pro Feld, `kein-format` ergibt die E-Mail-Meldung. Beleg: Lane Abnahme.

#### AC-5: E-Mail bereits vergeben
- [!] In diesem Lauf NICHT GEPRÜFT (Registrierungs-Kontingent: 5 pro Stunde, verbraucht von RLS-Skript und AC-1). Die zuständige Abbildung `email_vergeben` in `auth.rules.ts` ist im Diff unverändert. Erstprüfung: bestanden.

#### AC-6: Leeres Profil wird automatisch angelegt
- [x] **Zur Laufzeit belegt:** RLS-Skript, Check „Profil wird bei der Registrierung angelegt“ (`scripts/qa-rls-check.mjs:42`) → bestanden (vom Nutzer ausgeführt, 2026-12-20).

### Anmeldung

#### AC-7: Anmeldung mit richtigen Daten
- [x] Richtiges Passwort ergibt `x-action-redirect: /` und Sitzung. Nach Erfolg wird der eigene Zähler zurückgesetzt. Beleg: Lane Abnahme, `auth.actions.ts:72-80`.

#### AC-8: Einheitliche Fehlermeldung
- [x] Unbekannte Adressen ergeben wörtlich „E-Mail oder Passwort ist falsch.“, die Sperrmeldung ist für bestehende und nie existierende Adressen gleich. Beleg: Lane Abnahme und Lane Sicherheit, `auth.rules.ts:54-61`.

#### AC-9: Sperre nach 5 Fehlversuchen pro E-Mail in 15 Minuten
- [x] **Nacheinander:** 23 falsche Passwörter auf ein Konto → Versuche 1–5 „E-Mail oder Passwort ist falsch.“, 6–23 „Zu viele Versuche…“. Eine frische Adresse direkt danach ergab weiter `falsche_zugangsdaten`, es war also die Kontosperre und nicht die app-weite. Beleg: Lane Sicherheit (`bf.out` #1–#8).
- [x] **Gleichzeitig (BUG-1):** 12 parallele Fehlversuche auf eine frische Adresse (gemischte Groß-/Kleinschreibung, Leerzeichen) → genau 5 `falsche_zugangsdaten`, 7 `zu_viele_versuche`. Unabhängig davon in der Lane Abnahme: 6 parallele → 5 / 1, danach auch das richtige Passwort abgelehnt. Garantie im Code: ein einziges `INSERT … ON CONFLICT DO UPDATE … RETURNING` (`20261220000004_atomic_throttle.sql:38-50`), aufgerufen vor der Passwortprüfung (`auth.actions.ts:72` vor `:76`).

#### AC-10: Registrierungsbremse 5 pro Stunde und Quelle
- [x] Code-Garantie: Der Hook `hook_signup_throttle` nutzt jetzt das atomare `throttle_hit('signup-quelle:'||ip)` (`0004:113-135`). Zur Laufzeit belegt ist, dass legitime Registrierungen weiter durchgehen (RLS-Skript 3, Lane Abnahme 1).
- [!] Die Ablehnung der 6. Registrierung ist in diesem Lauf NICHT GEPRÜFT (Kontingent geschont für den RLS-Beleg). Erstprüfung: Bremse griff.

### Geschützter Bereich und Sitzung

#### AC-11: Abgemeldet → Anmeldeseite
- [x] Lane Sicherheit: `/`, `/einstellungen`, `/einstellungen/x`, `/%65instellungen`, `/foo` sowie Pfade mit `..` (`--path-as-is`) liefern 307 auf `/anmelden`. Bypass-Header ändern nichts. `src/proxy.ts` ist nicht im Diff. Unit-Test `src/proxy.test.ts` grün im Suite-Lauf.
- [!] „Auch nicht kurz sichtbar“ im Browser NICHT GEPRÜFT.

#### AC-12: Angemeldet → weg von Anmelde- und Registrierungsseite
- [x] Mit Sitzung liefern `/anmelden` und `/registrieren` 307 auf `/`. Beleg: Lane Abnahme, `src/proxy.test.ts`.

#### AC-13: Angemeldet bleiben nach Browser-Neustart
- übernommen (Erstprüfung: dauerhaftes Cookie, `Max-Age` 400 Tage). Diff berührt `src/lib/supabase` nicht.

#### AC-14: Abmelden beendet die Sitzung
- [x] Abmelde-Action ergibt 303 auf `/anmelden` und gelöschte Cookies. Beleg: Lane Abnahme (Server-Teil).
- [!] Zurück-Taste und bfcache NICHT GEPRÜFT (kein Browser).

#### AC-15: Link zu Einstellungen und „Abmelden“-Knopf
- übernommen (Erstprüfung bestanden). `src/app/(app)/page.tsx` nicht im Diff.

### Datenzugriff (RLS)

#### AC-16: Nutzer A kann das Profil von B weder lesen noch ändern
- [x] **Zur Laufzeit direkt über die Supabase-Schnittstelle belegt** (RLS-Skript, vom Nutzer ausgeführt, 2026-12-20, alle bestanden):
  - A liest Profil von B → keine Zeile (`qa-rls-check.mjs:46`)
  - A liest alle Profile → nur das eigene (`:48`)
  - A ändert Profil von B → nichts geändert (`:50`)
  - A löscht Profil von B → nichts gelöscht (`:52`)
  - A legt ein Profil für B an → abgelehnt (`:54`)
- [x] App-Ebene: `kontoLoeschen` ohne Sitzung hat keine Wirkung (Lane Sicherheit); `delete_own_account` hat keinen Parameter.

#### AC-17: Abgemeldete bekommen über Supabase keine Profile
- [x] **Zur Laufzeit belegt** (RLS-Skript): anonym `profiles` lesen → keine Daten (`:59`); anonym `auth_throttle` lesen → keine Daten (`:61`).

### Datenschutz

#### AC-18: Konto löschen
- [x] Server-Teil: Löschen mit Sitzung ergibt Redirect auf `/anmelden?grund=geloescht`. Beleg: Lane Abnahme. Header gegen Clickjacking jetzt auch auf `/einstellungen` (siehe BUG-4).
- [x] **Profil wird mitgelöscht, zur Laufzeit belegt** (RLS-Skript `:70`), und das Löschen von A lässt B unberührt (`:72`).

#### AC-19: Abbrechen löscht nichts
- übernommen (Erstprüfung: Code bestanden, Browser nicht geprüft). Komponente nicht im Diff.

#### AC-20: Datenschutzhinweise erreichbar
- übernommen (Erstprüfung bestanden). `/datenschutz` antwortet in diesem Lauf weiter mit 200 (Lane Regression).

#### AC-21: Bremsen-Daten nach höchstens 24 h gelöscht
- übernommen (Code: pg_cron-Job `auth-throttle-cleanup`, `0002:219-225`). 0004 ändert den Job nicht.
- [!] Ob der Job in der Cloud eingeplant ist, ist weiter NICHT GEPRÜFT. Nachsehen: Supabase → Integrations → Cron → `auth-throttle-cleanup`.

#### AC-22: Gelöschtes Konto: alte Daten ungültig, Neuregistrierung möglich
- [x] **Beide Teile zur Laufzeit belegt** (RLS-Skript): Login mit alten Daten nach Löschung schlägt fehl (`:76`), Neuregistrierung mit derselben Adresse möglich (`:79`).

## Sonderfälle

#### EC-1: Doppelklick auf „Registrieren“
- [!] In diesem Lauf NICHT GEPRÜFT (Kontingent). Erstprüfung: Garantie bestätigt (ein Konto pro E-Mail, Button während `pending` deaktiviert).

#### EC-2: Supabase nicht erreichbar
- [x] Code und Unit-Tests: Ist die Bremse nicht erreichbar, wird die Anmeldung abgelehnt (`consumeLoginAttempt` → `nicht_erreichbar`, `auth.data.ts`; `auth.data.test.ts`, `auth.actions.test.ts` grün).
- [ ] **BUG-11:** Eine E-Mail über 254 Zeichen zeigt fälschlich „Dienst gerade nicht erreichbar“, obwohl nichts ausgefallen ist.

#### EC-3: Sitzung abgelaufen oder Konto in anderem Tab gelöscht
- übernommen (Erstprüfung bestanden; Nebenbefund BUG-6). `src/proxy.ts` nicht im Diff. Gefälschtes `alg:none`-Cookie in diesem Lauf → 307 auf `?grund=abgelaufen` (Lane Sicherheit).

#### EC-4: E-Mail mit Großbuchstaben und Leerzeichen
- [x] Großschreibung und Leerzeichen am Rand zählen auf denselben Sperrschlüssel (12 parallele gemischte Schreibweisen → 5 Prüfungen). Beleg: Lane Sicherheit, Lane Abnahme; Normalisierung `lower(trim())` in `0004:75`.

#### EC-5: Fehler beim Löschen: alles oder nichts
- übernommen (Code und Unit-Test). Lösch-Pfad im Diff unverändert.

#### EC-6: Abmelden in einem von zwei Tabs
- übernommen (Erstprüfung bestanden).

## Sicherheitsprüfung

Kontrollen nach `docs/kit/guides/security.md`: SEC-01 bis SEC-06 und SEC-08 (Lane Sicherheit, mit `docs/kit/guides/auth-design.md`).

- [x] **Authentifizierung (SEC-03):** siehe AC-11, inkl. Bypass-Header und `..`-Pfade.
- [x] **Autorisierung, App-Ebene:** `kontoLoeschen` ohne Sitzung → 307 bzw. `{}` ohne Wirkung (`auth.actions.ts:91-92`).
- [x] **Autorisierung, RLS direkt:** RLS-Skript, siehe AC-16/AC-17 (vom Nutzer ausgeführt).
- [x] **CSRF auf Server Actions (SEC-05):** `anmelden` mit `Origin: https://evil.example` → 500 „Invalid Server Actions request.“, Action läuft nicht.
- [x] **Eingabeprüfung (SEC-02):** XSS-/SQL-Payloads und `login-quelle:lokal` als E-Mail → `ungueltige_eingabe` in ca. 40 ms, ohne Bremsen- oder Supabase-Aufruf. Datenbankseitig kein dynamisches SQL (`0004:80-81`).
- [!] **Rate Limiting auf normalen Seiten:** nicht umgesetzt (für das MVP optional). 30 Aufrufe von `/datenschutz` → 30× 200.
- [x] **Brute Force pro Konto, nacheinander und parallel (SEC-04):** siehe AC-9.
- [x] **Ein Passwort gegen viele Konten (Quelle, 20 pro 15 Min):** In einem frischen Fenster wurden genau 20 Versuche angenommen, ab dem 21. alles abgelehnt, auch für 6 frische Adressen.
- [x] **Spoofing per `X-Forwarded-For` (BUG-2):** 6 frische Adressen mit je eigenem XFF und 8 Versuche mit rotierendem XFF → alle abgelehnt. Die Quelle ist fest `login-quelle:lokal`.
- [!] **Brute Force direkt gegen Supabase Auth, an der App vorbei:** NICHT GEPRÜFT (kein anon-Key beim Prüfer). Akzeptiertes Restrisiko (`design.md`). Einstellung: Supabase → Authentication → Rate Limits → „Rate limit for sign-ups and sign-ins“.
- [x] **Keine Konto-Enumeration über die Meldung:** siehe AC-8.
- [!] **Enumeration über die Antwortzeit:** NICHT GEPRÜFT (kein bestehendes Testkonto in der Sicherheits-Lane). Gemessen nur: unbekannte Adresse 134–343 ms, gesperrt 59–111 ms, unabhängig von der Existenz des Kontos.
- [x] **Massenregistrierung:** Code-Garantie atomarer Hook (`0004:113-135`). Kein CAPTCHA, dokumentierte SEC-08-Ausnahme im Spec. Laufzeit-Ablehnung siehe AC-10 (nicht geprüft).
- [x] **Zugangsdaten nie in der URL:** `grep -rn "<form" src --include=*.tsx | grep -v components/ui` → 3 Treffer, alle POST bzw. Server Action; auch im SSR-HTML vor der Hydration.
- [x] **Keine Geheimnisse im Client-Bundle (SEC-01):** 27 ausgelieferte Chunks und `.next/static` → 0 Treffer für `sb_secret_|service_role|sb_publishable_|eyJhbGciOi|.supabase.co`.
- [x] **Keine Geheimnisse in der Git-Historie:** `git log -p --all` → 0 echte Schlüssel; nur Platzhalter in `.env.local.example` und `design.md`.
- [x] **Keine sensiblen Daten in Antworten:** nur `code`, `message`, `fieldErrors`, eingegebene E-Mail. Fehlgeschlagene Logins setzen keine Cookies.
- [x] **Sicherheits-Header (SEC-06, BUG-4):** siehe BUG-4.
- [x] **Freigabe der Bremsen-Funktionen (BUG-3):** `throttle_hit` für public/anon/authenticated entzogen (`0004:61`); RLS-Skript: anonymer Aufruf von `throttle_hit` abgelehnt (`:63`), `throttle_login_attempt('kein-format')` abgelehnt (`:65`).
- [ ] **BUG-10:** `throttle_reset_own` kann den gemeinsamen Quellen-Zähler mit eigener Sitzung beliebig oft verringern.
- [x] **Keine Zugangsdaten im Server-Log:** Die App loggt keine Passwörter (Dev-Server-Log geprüft).
- [x] **Prüfungen nicht abgeschwächt (SEC-08):** Test-Diffs ersetzen nur Assertions auf entfernte Funktionen durch gleichwertige; Konfigurationen (`package.json`, Vitest, ESLint, TS, dependency-cruiser, Playwright) → 0 Zeilen Diff.

**`[user]`-Aufgaben aus tasks.md:**
- [x] **T6 (E-Mail-Bestätigung aus):** nach Registrierung sofort angemeldet (AC-1, Lane Abnahme).
- [!] **T7 (Mindestlänge 8 in Supabase):** NICHT GEPRÜFT. Bitte prüfen: Supabase → Authentication → Sign In / Providers → Email → „Minimum password length“ = 8.
- [x] **T8 (Migrationen eingespielt):** `npx supabase migration list --remote` zeigte 0001–0004 lokal = remote (nach `db push` des Nutzers); zur Laufzeit antwortet `throttle_login_attempt` und zählt atomar.
- [x] **T9 (Hook „Before User Created“):** Registrierungen laufen durch den Hook (RLS-Skript, AC-1); die Ablehnung selbst wurde in diesem Lauf nicht ausgelöst (siehe AC-10).

## Regression

- [x] **Testsuite:** 6 Dateien, 51 bestanden, 0 fehlgeschlagen (`npm test`, ein Lauf vor den Lanes).
- [x] **Keine Deployed-Features:** INDEX zeigt PROJ-2 und PROJ-3 als Roadmap.
- [x] **Keine Skips oder Unterdrückungen:** `grep` nach `.skip/.only/eslint-disable/@ts-ignore` in `src` und `supabase` → 0 Treffer.
- [x] **Entfernte Assertions haben Ersatz:** Tests auf `checkThrottle`/`recordFailedAttempt` sind durch Tests auf `consumeLoginAttempt` ersetzt.
- [x] **Öffentliche Seiten, Routen, Redirects:** `/anmelden`, `/registrieren`, `/datenschutz` 200 mit richtigem Titel, `<html lang="de">`; gemeinsamer Rahmen unverändert; 28 Assets und 5 Schriften → 200.
- [x] **Sicherheits-Header auf allen Antworten**, auch Redirects und 404.
- [!] **E2E-Suite:** keine vorhanden. Übersprungen, kein Browser installiert.
- Beobachtung: Atomarität und Quellen-Grenze leben nur in SQL und haben keinen Unit-Test; belegt sind sie zur Laufzeit (siehe AC-9).

## Unit-Tests

- Die Tests für die Fehlerbehebung (`next.config.test.ts`, `auth.rules.test.ts`, `auth.schema.test.ts`, `auth.data.test.ts`, `auth.actions.test.ts`) hat `/build` geschrieben und per Gegenprobe gegen den alten Code rot gesehen (13 rot, danach 51 grün). Sie laufen im Suite-Lauf grün.
- `/qa` hat in diesem Lauf keine neuen Unit-Tests geschrieben: Die geänderte Logik in TypeScript ist durch diese Tests abgedeckt; die Atomarität liegt in SQL und ist nur zur Laufzeit prüfbar (oben belegt).
- `src/proxy.test.ts` aus der Erstprüfung: unverändert, grün.

## E2E-Tests
- Status: **nicht gelaufen** (für die kritischen Abläufe `/e2e-tests` ausführen)

## Nicht geprüft in diesem Lauf

- [!] **AC-5, EC-1, AC-10 (genaue Grenze):** Registrierungs-Kontingent (5 pro Stunde) wurde für den RLS-Beleg gebraucht. Erstprüfung jeweils bestanden.
- [!] **AC-21:** ob der pg_cron-Job in der Cloud eingeplant ist. Nachsehen: Supabase → Integrations → Cron.
- [!] **T7:** Mindestlänge in Supabase, siehe oben.
- [!] **Brute Force direkt gegen Supabase Auth:** akzeptiertes Restrisiko laut `design.md`.
- [!] **Enumeration über die Antwortzeit:** kein bestehendes Konto in der Sicherheits-Lane.
- [!] **Lücken im RLS-Skript** (Hinweis der Sicherheits-Lane): anonymer Aufruf von `throttle_reset_own`, `hook_signup_throttle`, `throttle_limits`, `delete_own_account` sowie mehrfacher Aufruf von `throttle_reset_own` mit Sitzung (BUG-10) sind nicht abgedeckt.
- [!] **EC-2, EC-5:** Ausfall bzw. Datenbankfehler zur Laufzeit nicht ausgelöst; nur Code und Unit-Tests.
- [!] **Browser-Interaktionen:** Feldmeldungen, Link „Zur Anmeldung“, Dialog, Zurück-Taste, Browser-Neustart.
- [!] **Darstellung in verschiedenen Browsern und responsives Layout (375/768/1440 px):** /qa läuft ohne Browser.
- [!] **Browser-Konsole und Netzwerk-Tab:** brauchen DevTools.
- [!] **Header am Produktions-Build:** nur am Dev-Server gemessen.
- [!] **Rate Limiting auf normalen Seiten:** nicht umgesetzt (optional).

## Gefundene Bugs

#### BUG-1: Login-Sperre lässt sich mit gleichzeitigen Anfragen umgehen
- **Schweregrad:** High
- **Status:** Fixed (2026-12-20, nachgeprüft)
- **Class:** Bremse prüft und zählt in zwei getrennten Schritten, nicht atomar (Check-then-act-Race)
- **Kontrolle / AC:** SEC-04 · AC-9 (gleiche Lücke im Registrierungs-Hook betraf AC-10)
- **Sweep (erneut):** `grep -rnE "rpc\('throttle_check'|from public\.throttle_check\(" src supabase/migrations | grep -v test` → 1 Treffer: `20261220000002_auth_throttle.sql:139`. Das ist die eingefrorene alte Migration; 0004 ersetzt den Hook und löscht `throttle_check` (`0004:138`). In `src` 0 Treffer.
- **Nachweis:** 12 parallele Fehlversuche → genau 5 Passwortprüfungen, 7 Sperren (vorher 12/12). Registrierungs-Hook: gleiche Garantie im Code (`0004:124`), Laufzeit-Ablehnung nicht ausgelöst.

#### BUG-2: Quellen-Bremse vertraut einem fälschbaren Header
- **Schweregrad:** Medium
- **Status:** Fixed (2026-12-20, nachgeprüft)
- **Class:** Ein Header, den der Client selbst setzen kann (`X-Forwarded-For`), wird für eine Sicherheitsentscheidung genutzt
- **Kontrolle / AC:** SEC-04 · AC-9 (Quellen-Grenze aus design.md)
- **Sweep (erneut):** `grep -rn "x-forwarded-for" src --include=*.ts --include=*.tsx | grep -v '\.test\.'` → 0 Treffer (erweitert um `headers()`, `x-real-ip`, `cf-connecting-ip`, `forwarded`: ebenfalls 0).
- **Nachweis:** Nach 20 gezählten Versuchen blieben auch Versuche mit wechselndem XFF gesperrt. Lösung laut `design.md`: ein fester, app-weiter Quellen-Zähler (Kompromiss: 20 Fehlversuche von irgendwem sperren die Anmeldung für alle bis zum Fensterende; vom Nutzer bestätigt, bei einer Veröffentlichung neu zu entscheiden).

#### BUG-3: Bremsen-Funktionen für anonyme Aufrufer mit frei wählbarem Schlüssel freigegeben
- **Schweregrad:** Medium
- **Status:** Fixed (2026-12-20, nachgeprüft) – mit dokumentierter SEC-08-Ausnahme für das verbleibende Restrisiko
- **Class:** Datenbankfunktion mit erhöhten Rechten (SECURITY DEFINER) ist für `anon` freigegeben und nimmt den Schlüssel vom Aufrufer an
- **Kontrolle / AC:** SEC-03, SEC-04 · AC-9, AC-10
- **Sweep (erneut):** `grep -n "to anon" supabase/migrations/*.sql` → 3 Treffer. `0002:121` und `0002:122` betreffen die in `0004:138-139` gelöschten Funktionen. `0004:90` ist die bewusst freigegebene `throttle_login_attempt(text)`: Sie nimmt nur eine geprüfte E-Mail an (Format und Länge, `0004:76`) und wählt die Schlüssel selbst. Das ist die benannte Ausnahme.
- **Nachweis:** RLS-Skript (vom Nutzer ausgeführt): anonymer Aufruf von `throttle_hit` abgelehnt, `throttle_login_attempt('kein-format')` abgelehnt. Restrisiko (Inhaber des anon-Keys können fremde Konten 15 Min sperren) in `design.md` als SEC-08-Ausnahme festgehalten, vom Nutzer bestätigt.
- **Hinweis:** Der Ausnahme in `design.md` fehlt ein ausdrücklicher Review-Auslöser (z. B. „vor einer Veröffentlichung neu entscheiden“), den die Notiz zu BUG-2 hat. Beim nächsten `/build` ergänzen.

#### BUG-4: Keine Sicherheits-Header (Clickjacking möglich)
- **Schweregrad:** Medium
- **Status:** Fixed (2026-12-20, nachgeprüft)
- **Class:** Browser-Sicherheits-Header fehlen in der Framework-Konfiguration
- **Kontrolle / AC:** SEC-06 · AC-18/19
- **Sweep (erneut):** `grep -rnE 'headers\(\)|X-Frame-Options|Content-Security-Policy|frame-ancestors' next.config.ts src/proxy.ts` → 5 Treffer in `next.config.ts` (vorher 0; der Fehler war die Abwesenheit).
- **Nachweis:** `curl -D -` auf 200-, 307-, 404- und Server-Action-Antworten: alle tragen `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: origin-when-cross-origin`, `Strict-Transport-Security`; kein `X-Powered-By`. Nur am Dev-Server gemessen.

#### BUG-5: Ablehnung durch Supabase („ungültige Eingabe“) erscheint ohne jede Meldung
- **Schweregrad:** Medium
- **Status:** Fixed (2026-12-20, nachgeprüft)
- **Class:** Server-Ergebnis „ungültige Eingabe“ ohne Feldfehler wird im Formular unterdrückt
- **Kontrolle / AC:** AC-2, AC-4
- **Sweep (erneut):** `grep -n "state.code !== 'ungueltige_eingabe'" src/features/auth/components/*.tsx` → 0 Treffer. Beide Formulare nutzen `formErrorMessage(state)` (`auth.rules.ts`), das die neutrale Meldung zeigt, wenn kein Feldfehler da ist.
- **Nachweis:** Unit-Tests in `auth.rules.test.ts`; das Schema fängt Passwörter über 72 Byte jetzt vorher ab (AC-2). Siehe aber BUG-12 zur Wortwahl.

#### BUG-6: Hinweis „Bitte melde dich erneut an“ auch für Besucher, die nie angemeldet waren
- **Schweregrad:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Sitzungs-Erkennung über das Präfix des Cookie-Namens statt über das Auth-Token-Cookie
- **Kontrolle / AC:** EC-3, EC-6
- **Sweep:** `grep -n "startsWith('sb-')" src/proxy.ts` → 1 Treffer (unverändert; Datei nicht im Diff)
- **Schritte zur Reproduktion:** Als anonymer Besucher eine scheiternde Registrierung absenden (Cookie `sb-…-auth-token-code-verifier` bleibt), dann `/` aufrufen → `/anmelden?grund=abgelaufen` statt `/anmelden`.

#### BUG-7: 404-Seite ist englisch
- **Schweregrad:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Fehlende eigene, deutsche Not-found- und Fehlerseite im App Router
- **Kontrolle / AC:** — (Sprache der App)
- **Sweep:** `find src/app -name 'not-found.tsx' -o -name 'error.tsx' -o -name 'global-error.tsx'` → 0 Treffer (in diesem Lauf bestätigt, Lane Regression)
- **Schritte zur Reproduktion:** `/anmelden/x` aufrufen → „404: This page could not be found.“

#### BUG-8: Beispielzeile unter „Deployments“ in features/INDEX.md
- **Schweregrad:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Übrig gebliebener Scaffold-Platzhalter in einem Abgabe-Dokument
- **Kontrolle / AC:** — (Abgabe: „INDEX.md mit korrekten Status-Einträgen“)
- **Sweep:** `grep -n "app.example.com" features/INDEX.md` → 1 Treffer
- **Schritte zur Reproduktion:** `features/INDEX.md` öffnen; die Zeile `_v1.0.0 · 2026-01-31 · https://app.example.com · PROJ-1, PROJ-2_` behauptet ein Deployment, das es laut PRD nie geben wird.

#### BUG-9: Sitzungs-Cookie ohne `HttpOnly`
- **Schweregrad:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Auth-Cookie für Skripte im Browser lesbar, obwohl kein Browser-Client es braucht
- **Kontrolle / AC:** SEC-03 (Verteidigung in der Tiefe) · AC-13
- **Sweep:** `grep -rn "httpOnly" src/lib/supabase` → 0 Treffer (Datei nicht im Diff)
- **Schritte zur Reproduktion:** Anmelden und das `Set-Cookie` von `sb-…-auth-token` ansehen: kein `HttpOnly`, kein `Secure` (Standard von `@supabase/ssr`).

#### BUG-10: `throttle_reset_own` kann den gemeinsamen Quellen-Zähler beliebig oft verringern
- **Schweregrad:** Low
- **Status:** Deferred (neuer Befund der Nachprüfung, 2026-12-20; nicht blockierend)
- **Class:** Eine SECURITY-DEFINER-Funktion, die einen gemeinsamen Sicherheitszähler lockert, ist für `authenticated` direkt aufrufbar und nicht an genau einen erfolgreichen Versuch gebunden
- **Kontrolle / AC:** SEC-04 · AC-9 (Quellen-Grenze aus design.md)
- **Sweep:** `grep -n "attempts - 1\|greatest(attempts" supabase/migrations/*.sql` → 1 Treffer (`0004:108`). `grep -n "to authenticated" supabase/migrations/*.sql` → 5 Treffer, davon betrifft nur `0002:123` (`throttle_reset_own`) einen Zähler.
- **Schritte zur Reproduktion (nur am Code belegt; der Prüfer hat keinen anon-Key):**
  1. Mit anon-Key und eigener Sitzung `rpc('throttle_reset_own')` 20-mal aufrufen.
  2. Erwartet: Der Quellen-Zähler sinkt höchstens um den eigenen erfolgreichen Versuch.
  3. Laut Code: Er sinkt um 20, die app-weite Grenze wird wirkungslos.
- **Einordnung:** Über die App allein nicht ausnutzbar (jeder erfolgreiche Login zählt +1, dann −1). Wer den anon-Key hat, kann die Bremse ohnehin direkt bei Supabase umgehen (akzeptiertes Restrisiko in `design.md`). Neu ist die Fähigkeit trotzdem.

#### BUG-11: E-Mail über 254 Zeichen zeigt „Dienst gerade nicht erreichbar“
- **Schweregrad:** Low
- **Status:** Deferred (neuer Befund der Nachprüfung, 2026-12-20; nicht blockierend)
- **Class:** Die Grenzen der Eingabeprüfung in der App weichen von denen der Datenbankfunktion ab; was nur die Datenbank ablehnt, erscheint als Ausfall
- **Kontrolle / AC:** EC-2 (Meldung nur für echte Ausfälle) · SEC-02
- **Sweep:** `grep -nE "254|\.max\(" src/features/auth/auth.schema.ts supabase/migrations/20261220000004_atomic_throttle.sql` → 1 Treffer (`0004:76`); das Schema hat keine Obergrenze.
- **Schritte zur Reproduktion:**
  1. Anmelden mit 300×`a` + `@example.com` und beliebigem Passwort.
  2. Erwartet: Feldfehler zur E-Mail.
  3. Tatsächlich: „Dienst gerade nicht erreichbar…“ (beide Lanes unabhängig).
- **Einordnung:** Schließt sicher: Die Ablehnung kommt vor jeder Zählung und Passwortprüfung. Nur die Meldung ist falsch.

#### BUG-12: Passwort-Obergrenze zählt Bytes, die Meldung sagt „Zeichen“
- **Schweregrad:** Low
- **Status:** Deferred (neuer Befund der Nachprüfung, 2026-12-20; nicht blockierend)
- **Class:** Fehlermeldung beschreibt eine andere Einheit als die geprüfte Grenze
- **Kontrolle / AC:** AC-2 (verständliche Meldung)
- **Sweep:** `grep -n 'PASSWORD_MAX_BYTES} Zeichen' src/features/auth/auth.schema.ts` → 1 Treffer
- **Schritte zur Reproduktion:** Registrieren mit 40×„ü“ (40 Zeichen, 80 Byte) → „Das Passwort darf höchstens 72 Zeichen lang sein.“, obwohl es nur 40 Zeichen hat.

## Zusammenfassung
- **Akzeptanzkriterien:** 22 Kriterien. In diesem Lauf geprüft und bestanden: 15 (AC-1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 14, 16, 17, 18, 22). Übernommen aus der Erstprüfung: 4 (AC-13, 15, 19, 20) sowie AC-21 per Code. Nicht geprüft in diesem Lauf: AC-5 und die genaue Grenze von AC-10 (Kontingent; Erstprüfung bestanden). Kein Kriterium fehlgeschlagen. AC-2 mit Low-Befund (BUG-12).
- **RLS-Beleg (Erfolgskriterium des PRD):** erbracht. Das vom Nutzer gestartete Skript zeigt zur Laufzeit, dass Nutzer A das Profil von B weder lesen noch ändern, löschen oder anlegen kann und dass Abgemeldete keine Profile sehen (14/14).
- **Sonderfälle:** EC-4 in diesem Lauf geprüft, EC-2 per Code/Unit-Test (mit BUG-11), EC-3/5/6 übernommen, EC-1 nicht geprüft (Kontingent).
- **Bugs:** 12 insgesamt (0 Critical, 1 High, 4 Medium, 7 Low). **Fixed:** 5 (BUG-1 bis BUG-5, nachgeprüft). **Deferred:** 7 (BUG-6 bis BUG-9 vom Nutzer bestätigt; BUG-10 bis BUG-12 neu, nach der Stopp-Regel der Nachprüfung). **Open:** 0.
- **Sicherheit:** 20 Prüfpunkte bestanden (inkl. T6, T8, T9), 1 neuer Low-Befund (BUG-10), 4 nicht geprüft (Brute Force direkt gegen Supabase, Enumeration über Antwortzeit, Rate Limiting normaler Seiten, T7).
- **Production Ready:** **JA** – keine offenen Critical- oder High-Bugs, alle Open-Bugs der Erstprüfung behoben und nachgeprüft, die Laufzeit-Kriterien wurden tatsächlich ausgeführt.

> „Production Ready: JA“ heißt nur: keine Critical- oder High-Bugs. Es heißt nicht, dass alles geprüft wurde. Die Punkte unter „Nicht geprüft“ bleiben offen, vor allem Browser-Darstellung, T7 und der Cron-Job (AC-21).
