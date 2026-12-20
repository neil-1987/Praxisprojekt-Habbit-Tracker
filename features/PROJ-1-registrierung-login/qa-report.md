# QA-Prüfbericht – PROJ-1 Registrierung & Login

**Geprüft:** 2026-12-20
**App-URL:** http://localhost:3000 (Dev-Server, `npm run dev`). Backend: das Supabase-Cloud-Projekt in eu-central-1, das zugleich Test- und einzige Umgebung ist.
**Prüfer:** QA Engineer (KI). Es gab drei unabhängige Prüf-Lanes, die den Build nicht kannten: Abnahme, Sicherheit und Regression. Zusammengeführt hat sie ein Owner.
**Umfang:** `full` (erster `/qa`-Lauf). Branch `Feature-1`, Stand `ef34bb1`.
**Testlauf:** `npm test` einmal vor den Lanes: 4 Dateien, 39 Tests bestanden, 0 fehlgeschlagen. Dazu kommen die neuen /qa-Unit-Tests in `src/proxy.test.ts`: 9 bestanden (siehe unten).

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft festgestellt · `[!] NICHT GEPRÜFT` in diesem Lauf nicht prüfbar (mit Grund)
>
> Die Lanes haben Server Actions so aufgerufen wie der Browser: mit `Next-Action`-Header und der Action-ID aus dem Client-Bundle. Die Testkonten (`qa-acc-…`, `qa-sec-…`) wurden angelegt und am Ende wieder gelöscht. In `auth_throttle` bleiben Zählerzeilen dieser Konten bis zu 24 h stehen.

## Akzeptanzkriterien

### Registrierung

#### AC-1: Registrierung mit gültigen Daten meldet direkt an
- [x] Die Registrierung mit `"  QA-ACC-…-A@Gmail.com  "` und gleichem Passwort/Wiederholung liefert `x-action-redirect: /` und das Cookie `sb-…-auth-token`. `GET /` liefert 200 mit „Willkommen“ und der kleingeschriebenen Adresse. Beleg: Lane Abnahme `signupA.cjs` und `src/features/auth/auth.actions.ts:55-69`.

#### AC-2: Passwort kürzer als 8 Zeichen
- [x] `1234567` → `ungueltige_eingabe` mit dem Feldfehler „Das Passwort muss mindestens 8 Zeichen lang sein.“ Es gibt keinen Redirect und keinen Supabase-Aufruf. Beleg: `auth.schema.ts:19-22`, `auth.actions.ts:57-60`.
- [!] Die Darstellung am Feld im Browser ist NICHT GEPRÜFT, weil es keinen Browser gibt.

#### AC-3: Passwort und Wiederholung stimmen nicht überein
- [x] `12345678`/`12345679` → Feldfehler „Die Passwörter stimmen nicht überein.“ am Wiederholungsfeld. Beleg: `auth.schema.ts:25-28`, HTTP-Probe der Lane Abnahme.

#### AC-4: Leere Felder oder ungültige E-Mail
- [x] Alle Felder leer ergibt drei eigene Meldungen. `kein-format` ergibt die E-Mail-Meldung. Kombinierte Fehler ergeben je eine Meldung pro Feld. Eine E-Mail nur aus Leerzeichen ergibt „Bitte gib deine E-Mail-Adresse ein.“ Beleg: Lane Abnahme `t1.cjs`.

#### AC-5: E-Mail bereits vergeben
- [x] Eine zweite Registrierung mit derselben Adresse in Großbuchstaben → `email_vergeben` mit „Die Registrierung ist mit dieser E-Mail-Adresse nicht möglich. Hast du schon ein Konto?“ Es gibt keine Sitzung. Beleg: `dupA.cjs`.
- [!] Der Link „Zur Anmeldung“ wird nur im Client gerendert (`signup-form.tsx:250-256`). NICHT GEPRÜFT im Browser.

#### AC-6: Leeres Profil wird automatisch angelegt
- [!] NICHT GEPRÜFT zur Laufzeit. Die Tabelle `profiles` ist von außen nicht abfragbar: Der anon-Key wird nicht an den Browser ausgeliefert, und `.env.local` ist für den Prüfer gesperrt (SEC-01). Code-Garantie: Trigger `on_auth_user_created` → `handle_new_user` fügt in derselben Transaktion ein (`supabase/migrations/20261220000001_profiles.sql:45-61`).

### Anmeldung

#### AC-7: Anmeldung mit richtigen Daten
- [x] `"  QA-ACC-…@GMAIL.COM "` mit richtigem Passwort ergibt `x-action-redirect: /` und ein Sitzungs-Cookie. `GET /` liefert 200. Beleg: `login1.cjs`.

#### AC-8: Einheitliche Fehlermeldung
- [x] Eine unbekannte Adresse und ein bestehendes Konto mit falschem Passwort liefern beide wörtlich „E-Mail oder Passwort ist falsch.“ Belegt von zwei Lanes, unabhängig voneinander. Code: `auth.rules.ts:62-69`.

#### AC-9: Sperre nach 5 Fehlversuchen pro E-Mail in 15 Minuten
- [x] **Nacheinander:** Bei 22 falschen Passwörtern gegen ein Konto ergaben die Versuche 1–5 „E-Mail oder Passwort ist falsch.“, die Versuche 6–22 „Zu viele Versuche. Bitte versuche es in 15 Minuten erneut.“ Danach wurde auch das richtige Passwort abgelehnt, ebenso mit anderer Quell-IP und anderer Schreibweise der Adresse. Belegt von beiden Lanes, Sicherheit und Abnahme.
- [ ] **BUG-1:** **Gleichzeitig:** 12 parallele Fehlversuche erreichten alle die Passwortprüfung. Siehe BUG-1.

#### AC-10: Registrierungsbremse 5 pro Stunde und Quelle
- [x] Die Bremse greift und zeigt den Spec-Text: Nach den Registrierungen dieser Prüfung wurde eine weitere mit „Zu viele Registrierungen, bitte später erneut versuchen.“ abgelehnt. Ein Login direkt danach klappte, die Ablehnung kam also vom Hook, nicht vom IP-Limit von Supabase. Beleg: Lane Sicherheit, Lane Abnahme `reg2.cjs`, Hook `…0002_auth_throttle.sql:189-213`.
- [!] Die genaue Zählgrenze (die 6. Registrierung wird abgelehnt) ist NICHT GEPRÜFT. Die Lanes teilen sich eine IP, insgesamt waren es 4 erfolgreiche Registrierungen vor der Ablehnung. Der Zählerstand in der Datenbank ist nicht einsehbar.

### Geschützter Bereich und Sitzung

#### AC-11: Abgemeldet → Anmeldeseite
- [x] `/`, `/einstellungen`, `/einstellungen/x`, `/foo`, `/api/x` und `/%65instellungen` liefern 307 auf `/anmelden`, der Body ist nur der Pfad. Bypass-Header (`x-middleware-subrequest`, `RSC`, `Next-Router-Prefetch`, `x-nextjs-data`) ändern nichts. Code: `src/proxy.ts:35-39`, zweite Prüfung in `src/app/(app)/layout.tsx:12-13`. Unit-Test: `src/proxy.test.ts`.
- [!] „Auch nicht kurz sichtbar“ im Browser ist NICHT GEPRÜFT. Die Umleitung passiert vor dem Rendern.

#### AC-12: Angemeldet → weg von Anmelde- und Registrierungsseite
- [x] Mit Sitzung liefern `/anmelden` und `/registrieren` 307 auf `/`. Beleg: `dupA.cjs`, Unit-Test `src/proxy.test.ts`.

#### AC-13: Angemeldet bleiben nach Browser-Neustart
- [x] Mechanismus geprüft: Das Auth-Cookie ist dauerhaft (`Max-Age=34560000`, 400 Tage) und kein Session-Cookie.
- [!] Einen echten Browser-Neustart gab es nicht. NICHT GEPRÜFT.

#### AC-14: Abmelden beendet die Sitzung
- [x] Die Abmelde-Action ergibt 303 auf `/anmelden` und `auth-token=; Max-Age=0`. Das alte Cookie danach erneut gesendet ergibt 307 auf `/anmelden?grund=abgelaufen`. Die Sitzung ist also auch serverseitig beendet. Geschützte Seiten sind `force-dynamic` (`(app)/layout.tsx:5`).
- [!] Zurück-Taste und bfcache sind NICHT GEPRÜFT (kein Browser). `Cache-Control: no-store` wurde nur am Dev-Server gemessen.

#### AC-15: Link zu Einstellungen und „Abmelden“-Knopf
- [x] Das SSR-HTML von `/` mit Sitzung enthält `href="/einstellungen"` und den Button „Abmelden“ in einem POST-Formular. Code: `src/app/(app)/page.tsx:23-28`.

### Datenzugriff (RLS)

#### AC-16: Nutzer A kann das Profil von B weder lesen noch ändern
- [x] Auf App-Ebene geprüft: Die App hat keine Schnittstelle, die eine fremde Nutzer-ID annimmt. X rief `kontoLoeschen` mit Ys ID als Argument auf; gelöscht wurde X, Y blieb angemeldet. Code: `delete_own_account` hat keinen Parameter und nutzt `auth.uid()` (`…0003_delete_own_account.sql`).
- [!] **Direkt über die Supabase-Schnittstelle NICHT GEPRÜFT.** Ohne anon-Key ist kein REST-Aufruf möglich. Code: RLS ist an, SELECT/UPDATE nur bei `auth.uid() = id`, UPDATE mit `with check`, keine INSERT-/DELETE-Policy (`…0001_profiles.sql:13-26`). **Der PRD verlangt als Erfolgskriterium einen Beleg zur Laufzeit.** Übergabe siehe „Nicht geprüft“.

#### AC-17: Abgemeldete bekommen über Supabase keine Profile
- [!] NICHT GEPRÜFT zur Laufzeit, Grund wie bei AC-16. Code: Die Policies gelten nur `to authenticated`, für anon gibt es keine (`…0001_profiles.sql:17-26`).

### Datenschutz

#### AC-18: Konto löschen
- [x] `kontoLoeschen` mit Sitzung ergibt `x-action-redirect: /anmelden?grund=geloescht`, die Cookies werden gelöscht und die Seite zeigt „Dein Konto wurde gelöscht.“ Ein Login mit den alten Daten danach ergibt `falsche_zugangsdaten`. Beleg: `del.cjs`, außerdem drei Löschungen der Lane Sicherheit.
- [!] Dass das Profil mitgelöscht wird, ist NICHT GEPRÜFT zur Laufzeit (kein anon-Key). Code: `delete from auth.users` plus `on delete cascade` (`…0001_profiles.sql:5`). Gewohnheiten und Erledigungen gibt es noch nicht (PROJ-3).

#### AC-19: Abbrechen löscht nichts
- [x] Code: „Abbrechen“ ist `AlertDialogCancel` ohne Action. Nur „Endgültig löschen“ ruft `kontoLoeschen` auf (`delete-account-section.tsx:63-76`).
- [!] Abbrechen und Schließen im Browser sind NICHT GEPRÜFT (reine Client-Interaktion).

#### AC-20: Datenschutzhinweise erreichbar
- [x] Der Link `href="/datenschutz"` steht im HTML von `/anmelden`, `/registrieren` und `/einstellungen`. `/datenschutz` liefert abgemeldet und angemeldet 200 und enthält Daten, Zweck, Supabase/EU Frankfurt und den Weg zum Löschen. Code: `src/app/datenschutz/page.tsx:22-62`. Unit-Test: `src/proxy.test.ts`.

#### AC-21: Bremsen-Daten nach höchstens 24 h gelöscht
- [x] Code: Der pg_cron-Job `auth-throttle-cleanup` läuft stündlich und löscht Einträge älter als 23 h (`…0002_auth_throttle.sql:219-225`).
- [!] Ob der Job in der Cloud-Datenbank eingeplant ist, ist NICHT GEPRÜFT (kein Datenbankzugang ohne Geheimnis).

#### AC-22: Gelöschtes Konto: alte Daten ungültig, Neuregistrierung möglich
- [x] Teil 1: Der Login mit alten Zugangsdaten nach der Löschung schlägt fehl (`del.cjs`).
- [!] Teil 2, die Neuregistrierung mit derselben Adresse, ist NICHT GEPRÜFT. Die Registrierungsbremse war zu diesem Zeitpunkt ausgeschöpft.

## Sonderfälle

#### EC-1: Doppelklick auf „Registrieren“
- [x] Garantie bestätigt: Supabase lässt pro E-Mail nur ein Konto zu, zur Laufzeit an der Doppelung in AC-5 gesehen. Der Button ist während `pending` deaktiviert (`signup-form.tsx:301`).
- [!] Gleichzeitige Doppel-Registrierung ist NICHT GEPRÜFT (Registrierungs-Kontingent). „Keine Fehlerseite“ im Browser ist nicht gesehen.

#### EC-2: Supabase nicht erreichbar
- [x] Code und Unit-Tests: Netzwerkfehler ergeben `dienst_nicht_erreichbar`, und die Anmeldung wird abgelehnt, wenn die Bremse nicht erreichbar ist (`auth.data.ts:76-95`, `auth.rules.ts:51,58-59`). Die E-Mail bleibt erhalten. Tests: `auth.actions.test.ts`, `auth.rules.test.ts`, `auth.data.test.ts` (grün im Suite-Lauf).
- [!] Ein Ausfall zur Laufzeit wurde nicht ausgelöst.

#### EC-3: Sitzung abgelaufen oder Konto in anderem Tab gelöscht
- [x] Mit den alten Cookies ergibt `GET /` 307 auf `/anmelden?grund=abgelaufen` mit „Bitte melde dich erneut an.“ `kontoLoeschen` mit widerrufener Sitzung löscht nichts. Unit-Test: `src/proxy.test.ts`.
- [!] Wie der Next-Client das 307 auf einen Server-Action-POST darstellt, ist NICHT GEPRÜFT (kein Browser).
- Nebenbefund: siehe BUG-6.

#### EC-4: E-Mail mit Großbuchstaben und Leerzeichen
- [x] Registrierung, Login, Duplikat-Erkennung und Sperrschlüssel funktionieren mit Großbuchstaben und Leerzeichen am Rand. Code: `auth.schema.ts:6-14`.

#### EC-5: Fehler beim Löschen: alles oder nichts
- [x] Code und Unit-Test: eine DELETE-Anweisung in einer Funktion mit Kaskade (eine Transaktion). Bei einem Fehler erscheint eine Meldung im Dialog, und der Nutzer bleibt angemeldet (`auth.actions.ts:109-111`, `auth.actions.test.ts:144-150`).
- [!] Ein Datenbankfehler zur Laufzeit wurde nicht ausgelöst.

#### EC-6: Abmelden in einem von zwei Tabs
- [x] Nach der Abmeldung führt derselbe Cookie-Satz zu 307 auf `?grund=abgelaufen`. Eine separate zweite Sitzung wurde ebenfalls ungültig (globaler Sign-out). Beleg: `logout.cjs`.

### Weitere geprüfte Grenzfälle
- [x] Genau an der Grenze: Fehlversuch #5 wird noch geprüft, #6 ist gesperrt.
- [x] Die Sperrmeldung erscheint auch für unbekannte Adressen, verrät also nichts über bestehende Konten.
- [x] `?grund=<script>` wird nicht ausgegeben (Whitelist `noticeReason`).
- [x] Gefälschte Sitzungen (JWT `alg:none`, umgeschriebenes `sub`, fremdes Nutzerobjekt im Cookie) werden nicht akzeptiert. Beleg: Lane Sicherheit `forge.mjs`.

## Sicherheitsprüfung

Kontrollen nach `docs/kit/guides/security.md`: SEC-01 bis SEC-06 und SEC-08.

- [x] **Authentifizierung:** ohne Anmeldung kein Zugriff, siehe AC-11. Auch Bypass-Header und kodierte Pfade helfen nicht. Beleg: curl-Proben, `src/proxy.ts:35-39`.
- [x] **Autorisierung (App-Ebene):** Es gibt keinen Weg, fremde Daten über die App anzusprechen, siehe AC-16 (`kontoLoeschen` mit fremder ID).
- [!] **Autorisierung (RLS direkt):** NICHT GEPRÜFT, weil der anon-Key nicht verfügbar ist (siehe AC-16/17).
- [x] **CSRF auf Server Actions (SEC-05):** `kontoLoeschen` mit `Origin: https://evil.example` ergibt 500 „Invalid Server Actions request.“ Das Konto blieb bestehen.
- [x] **Eingabeprüfung (SEC-02):** XSS- und SQL-Payloads als E-Mail ergeben `ungueltige_eingabe`, als Passwort die normale Fehlermeldung. Werte werden escaped zurückgegeben, `dangerouslySetInnerHTML` kommt im Feature-Code nicht vor. Zod läuft auf dem Server (`auth.actions.ts:57,74`).
- [!] **Rate Limiting auf normalen Seiten:** NICHT GEPRÜFT, nicht umgesetzt (für das MVP optional). 30 schnelle Aufrufe von `/datenschutz` ergaben 30-mal 200.
- [ ] **BUG-1:** **Brute Force pro Konto:** Nacheinander wirkt die Sperre (ab Versuch 6). Gleichzeitig lässt sie sich umgehen, siehe BUG-1.
- [x] **Ein Passwort gegen viele Konten (Quelle, 20 pro 15 Minuten):** Nacheinander mit festem Absender wurde der 21. Fehlversuch abgelehnt.
- [ ] **BUG-2:** Mit einem gefälschten `X-Forwarded-For`-Header lässt sich die Quellen-Bremse umgehen, siehe BUG-2.
- [!] **Brute Force direkt gegen Supabase Auth, an der App vorbei:** NICHT GEPRÜFT (kein anon-Key). Auf diesem Weg gilt laut design.md nur das IP-Limit von Supabase. Das ist ein bekanntes, akzeptiertes Restrisiko und schützt nicht gegen verteilte Angriffe. Einstellung zum Prüfen: Supabase → Authentication → Rate Limits → „Rate limit for sign-ups and sign-ins“.
- [x] **Keine Konto-Enumeration beim Login:** gleiche Meldung für unbekannte Adresse und falsches Passwort (AC-8). Die Antwortzeiten unterscheiden sich leicht (bestehendes Konto ca. 306–372 ms, unbekannt meist um 200 ms). Das ist eine Beobachtung, kein Befund: Die Registrierung nennt vergebene Adressen ohnehin bewusst (AC-5, Produktentscheidung).
- [x] **Massenregistrierung:** Die Registrierungsbremse greift (AC-10). Kein CAPTCHA, das ist die dokumentierte SEC-08-Ausnahme im Spec.
- [x] **Zugangsdaten nie in der URL:** Alle 3 Formulare sind `method="post"` mit Server Action. Sweep `grep -rn "<form" src --include=*.tsx | grep -v components/ui` ergibt 3 Treffer, alle POST.
- [x] **Keine Geheimnisse im Client-Bundle (SEC-01):** Die Suche nach `sb_secret_`, `service_role`, `eyJhbGciOi`, `sb_publishable_` und der Projekt-URL in 31 Chunks sowie `.next/static` ergab 0 Treffer.
- [x] **Keine Geheimnisse in der Git-Historie:** `git log -p --all` fand nur Test-Passwörter und Platzhalter in `.env.local.example`.
- [x] **Keine sensiblen Daten in Antworten:** Action-Antworten enthalten nur `code`, `message` und die eingegebene E-Mail. Seiten enthalten keine Tokens, keine UUID und kein `app_metadata`.
- [ ] **BUG-3:** Die Bremsen-Funktionen sind für `anon` freigegeben und nehmen beliebige Schlüssel an, siehe BUG-3.
- [ ] **BUG-4:** Es werden keine Sicherheits-Header gesetzt, siehe BUG-4.

**`[user]`-Aufgaben aus tasks.md:**
- [x] **T6 (E-Mail-Bestätigung aus):** beobachtbar, nach der Registrierung sofort angemeldet (AC-1).
- [!] **T7 (Mindestlänge 8 in Supabase):** NICHT GEPRÜFT. Die App prüft vorher selbst, ein Direktaufruf ist ohne anon-Key nicht möglich. Bitte prüfen: Supabase → Authentication → Sign In / Providers → Email → „Minimum password length“ = 8.
- [x] **T8 (Migrationen eingespielt):** indirekt geprüft. Bremse, `throttle_reset_own` und `delete_own_account` verhalten sich wie in den Migrationen beschrieben.
- [x] **T9 (Hook „Before User Created“):** beobachtbar, die Registrierungsbremse lehnte ab (AC-10).

## Regression

- [x] **Testsuite:** 4 Dateien, 39 bestanden, 0 fehlgeschlagen (`npm test`, ein Lauf vor den Lanes).
- [x] **Prüfungen nicht abgeschwächt:** `git diff main..HEAD` über `package.json`, Vitest-, ESLint-, TS-, dependency-cruiser- und Playwright-Konfiguration ergibt 0 Zeilen. `grep` nach `.skip/.only/eslint-disable/@ts-ignore` in `src` und `supabase` ergibt 0 Treffer.
- [x] **Keine Deployed-Features:** INDEX zeigt PROJ-2 und PROJ-3 als Roadmap. Die Zeile unter „Deployments“ ist die Beispielzeile aus dem Scaffold (siehe BUG-8).
- [x] **Öffentliche Seiten:** `/anmelden`, `/registrieren` und `/datenschutz` liefern 200 mit richtigem Titel. `<html lang="de">` ist überall gesetzt, auch auf der 404-Seite.
- [x] **Gemeinsamer Rahmen:** Marke „Habit-Tracker“, Datenschutz-Link und Querlinks stehen im HTML. Der Toaster wird gerendert. Alle 25 `/_next/`-Assets liefern 200.
- [!] **E2E-Suite:** keine vorhanden (`tests/` fehlt). Übersprungen, es wurde kein Browser installiert.

## Unit-Tests aus /qa

- [x] `src/proxy.test.ts` testet die Zugangsregel: 9 Tests zu AC-11, AC-12, AC-20, EC-3 und EC-6, ähnlichen Pfaden und Cookie-Übernahme. `npx vitest run src/proxy.test.ts` ergibt 9 bestanden.
- [x] **Gegenprobe:** Die Datei lief gegen eine absichtlich kaputte Kopie von `proxy.ts`, in zwei Runden. Runde 1 ergab 6 rot, Runde 2 gezielt für die übrigen 3 ergab 3 rot. Jeder Test ist also mindestens einmal rot geworden. Danach wurde die Kopie entfernt, das Original lief wieder mit 9 bestanden.

## E2E-Tests
- Status: **nicht gelaufen** (für die kritischen Abläufe `/e2e-tests` ausführen)

## Nicht geprüft in diesem Lauf

- [!] **RLS direkt über die Supabase-Schnittstelle (AC-16, AC-17), Profil-Anlage (AC-6), Profil-Löschung (AC-18):** Der anon-Key wird nicht an den Browser ausgeliefert, und `.env.local` darf der Prüfer nicht lesen. **Der PRD verlangt hierfür einen Laufzeit-Beleg.** Übergabe: ein kleines Prüfskript, das der Nutzer selbst im Terminal mit seinen Schlüsseln startet (`node --env-file=.env.local …`). Es legt zwei Konten an, versucht A → B lesen/ändern und eine anonyme Abfrage, und gibt nur die Ergebnisse aus, keine Schlüssel. Sinnvoll im nächsten `/qa`-Lauf, wenn die Registrierungsbremse wieder frei ist.
- [!] **AC-10, genaue Grenze; AC-22, Neuregistrierung; EC-1, gleichzeitige Doppel-Registrierung:** Das Registrierungs-Kontingent dieser IP war ausgeschöpft.
- [!] **AC-21:** ob der pg_cron-Job in der Cloud eingeplant ist. Ohne Datenbankzugang nicht prüfbar. Nachsehen: Supabase → Integrations → Cron → Job `auth-throttle-cleanup`.
- [!] **T7:** Mindestlänge in Supabase, siehe oben.
- [!] **Brute Force direkt gegen Supabase Auth:** akzeptiertes Restrisiko laut design.md.
- [!] **EC-2, EC-5:** Ausfall bzw. Datenbankfehler zur Laufzeit. Nur über Code und Unit-Tests belegt.
- [!] **Browser-Interaktionen:** Feldmeldungen, Link „Zur Anmeldung“, Dialog Abbrechen/Schließen, Zurück-Taste, Browser-Neustart (AC-2, 5, 11, 13, 14, 19, EC-3).
- [!] **Darstellung in verschiedenen Browsern (Chrome, Firefox, Safari):** /qa läuft ohne Browser.
- [!] **Responsives Layout bei 375, 768 und 1440 px:** braucht einen echten Viewport.
- [!] **Browser-Konsole und Netzwerk-Tab:** brauchen DevTools.
- [!] **Header- und Cache-Werte:** nur am Dev-Server gemessen, nicht am Produktions-Build.
- [!] **Rate Limiting auf normalen Seiten:** nicht umgesetzt (optional).

## Gefundene Bugs

#### BUG-1: Login-Sperre lässt sich mit gleichzeitigen Anfragen umgehen
- **Schweregrad:** High
- **Status:** Open
- **Class:** Bremse prüft und zählt in zwei getrennten Schritten, nicht atomar (Check-then-act-Race)
- **Kontrolle / AC:** SEC-04 · AC-9 (gleiche Lücke im Registrierungs-Hook betrifft AC-10)
- **Sweep:** `grep -rnE "rpc\('throttle_check'|from public\.throttle_check\(" src supabase/migrations | grep -v test` ergibt 2 Treffer: `src/features/auth/auth.data.ts:26` und `supabase/migrations/20261220000002_auth_throttle.sql:139`
- **Schritte zur Reproduktion:**
  1. 12 Anmeldeversuche mit falschem Passwort für dasselbe Konto **gleichzeitig** abschicken.
  2. Erwartet: Höchstens 5 erreichen die Passwortprüfung, der Rest bekommt „Zu viele Versuche…“.
  3. Tatsächlich: Alle 12 bekamen „E-Mail oder Passwort ist falsch.“, erreichten also die Passwortprüfung. Erst die 13. Anfrage danach wurde gesperrt.
- **Ursache:** `auth.actions.ts:83` fragt die Bremse ab, `:87` prüft das Passwort, `:90` zählt den Fehlversuch. Parallele Anfragen sehen alle den alten Zählerstand. Ein Angreifer kann so pro 15-Minuten-Fenster beliebig viele Passwörter probieren. Dasselbe Muster steckt im Registrierungs-Hook (`throttle_check` in Zeile 139, Zählung in Zeile 149).

#### BUG-2: Quellen-Bremse vertraut einem fälschbaren Header
- **Schweregrad:** Medium
- **Status:** Open (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Ein Header, den der Client selbst setzen kann (`X-Forwarded-For`), wird für eine Sicherheitsentscheidung genutzt
- **Kontrolle / AC:** SEC-04 · AC-9 (Quellen-Grenze aus design.md)
- **Sweep:** `grep -rn "x-forwarded-for" src --include=*.ts --include=*.tsx | grep -v '\.test\.'` ergibt 2 Treffer: `auth.actions.ts:80`, `auth.rules.ts:35`
- **Schritte zur Reproduktion:**
  1. Mit festem `X-Forwarded-For: 203.0.113.77` 20 Fehlversuche gegen verschiedene Adressen senden. Der 21. wird gesperrt.
  2. Denselben Versuch mit `X-Forwarded-For: 203.0.113.200` senden.
  3. Erwartet: weiterhin gesperrt. Tatsächlich: wieder frei.
- **Zusatz:** Ein über 400 Zeichen langer Header erzeugt einen Schlüssel über der CHECK-Grenze (320). Die Zählung scheitert dann still (`auth.data.ts:42` verschluckt den Fehler).
- **Hinweis:** design.md nennt die Fälschbarkeit als bekannten Kompromiss. Eine SEC-08-Ausnahme im Spec gibt es dafür aber nicht. Die Sperre pro Konto bleibt davon unberührt.

#### BUG-3: Bremsen-Funktionen für anonyme Aufrufer mit frei wählbarem Schlüssel freigegeben
- **Schweregrad:** Medium
- **Status:** Open (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Datenbankfunktion mit erhöhten Rechten (SECURITY DEFINER) ist für `anon` freigegeben und nimmt den Schlüssel vom Aufrufer an
- **Kontrolle / AC:** SEC-03, SEC-04 · AC-9, AC-10
- **Sweep:** `grep -n "to anon" supabase/migrations/*.sql` ergibt 2 Treffer: `20261220000002_auth_throttle.sql:121` und `:122`
- **Schritte zur Reproduktion (nur am Code belegt, nicht ausgeführt, weil kein anon-Key verfügbar war):**
  1. Mit dem öffentlichen anon-Key `rpc('throttle_record_failure', { p_key: 'login-konto:opfer@…' })` fünfmal aufrufen.
  2. Erwartet: Nur die App selbst kann Fehlversuche zählen.
  3. Tatsächlich laut Code: Jeder kann (a) beliebige Konten sperren, (b) die Registrierung für beliebige IPs sperren, (c) die Tabelle mit Zeilen füllen und (d) mit `throttle_check` abfragen, ob eine Adresse gesperrt ist.

#### BUG-4: Keine Sicherheits-Header (Clickjacking möglich)
- **Schweregrad:** Medium
- **Status:** Open (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Browser-Sicherheits-Header fehlen in der Framework-Konfiguration
- **Kontrolle / AC:** SEC-06 · betrifft AC-18/19 (Löschdialog könnte in fremdem Frame angeklickt werden)
- **Sweep:** `grep -rnE 'headers\(\)|X-Frame-Options|Content-Security-Policy|frame-ancestors' next.config.ts src/proxy.ts` ergibt 0 Treffer (das ist der Fehler)
- **Schritte zur Reproduktion:**
  1. `curl -sI http://localhost:3000/anmelden` aufrufen.
  2. Erwartet: `X-Frame-Options` oder CSP `frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`.
  3. Tatsächlich: keiner davon, dafür `X-Powered-By: Next.js`.

#### BUG-5: Ablehnung durch Supabase („ungültige Eingabe“) erscheint ohne jede Meldung
- **Schweregrad:** Medium
- **Status:** Open (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Server-Ergebnis „ungültige Eingabe“ ohne Feldfehler wird im Formular unterdrückt
- **Kontrolle / AC:** AC-2, AC-4 (verständliche Meldung)
- **Sweep:** `grep -n "state.code !== 'ungueltige_eingabe'" src/features/auth/components/*.tsx` ergibt 2 Treffer. Dazu `grep -n "return 'ungueltige_eingabe'" src/features/auth/auth.rules.ts` mit 1 Treffer (`auth.rules.ts:50`).
- **Schritte zur Reproduktion:**
  1. Registrieren mit einer Eingabe, die das App-Schema durchlässt, Supabase aber ablehnt, z. B. ein Passwort über 72 Zeichen. Das Schema hat keine Obergrenze.
  2. Erwartet: eine verständliche Meldung.
  3. Tatsächlich laut Code: `weak_password`/`validation_failed` werden zu `ungueltige_eingabe` ohne Feldfehler, und das Formular blendet genau diesen Fall aus. Der Nutzer sieht nichts.
- **Hinweis:** Der Code-Pfad ist geprüft. Welchen Fehlercode Supabase für über 72 Zeichen genau sendet, ist nicht zur Laufzeit bestätigt.

#### BUG-6: Hinweis „Bitte melde dich erneut an“ auch für Besucher, die nie angemeldet waren
- **Schweregrad:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Sitzungs-Erkennung über das Präfix des Cookie-Namens statt über das Auth-Token-Cookie
- **Kontrolle / AC:** EC-3, EC-6
- **Sweep:** `grep -n "startsWith('sb-')" src/proxy.ts` ergibt 1 Treffer
- **Schritte zur Reproduktion:**
  1. Als anonymer Besucher eine Registrierung absenden, die scheitert (z. B. Adresse vergeben). Danach bleibt das Cookie `sb-…-auth-token-code-verifier` zurück.
  2. `/` aufrufen.
  3. Erwartet: `/anmelden` ohne Hinweis. Tatsächlich: `/anmelden?grund=abgelaufen`.

#### BUG-7: 404-Seite ist englisch
- **Schweregrad:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Fehlende eigene, deutsche Not-found- und Fehlerseite im App Router
- **Kontrolle / AC:** — (kein AC, Sprache der App)
- **Sweep:** `find src/app -name 'not-found.tsx' -o -name 'error.tsx' -o -name 'global-error.tsx'` ergibt 0 Treffer
- **Schritte zur Reproduktion:** `/anmelden/x` aufrufen. Es erscheint „404: This page could not be found.“

#### BUG-8: Beispielzeile unter „Deployments“ in features/INDEX.md
- **Schweregrad:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Übrig gebliebener Scaffold-Platzhalter in einem Abgabe-Dokument
- **Kontrolle / AC:** — (Abgabe: „INDEX.md mit korrekten Status-Einträgen“)
- **Sweep:** `grep -n "app.example.com" features/INDEX.md` ergibt 1 Treffer
- **Schritte zur Reproduktion:** `features/INDEX.md` öffnen. Die Zeile `_v1.0.0 · 2026-01-31 · https://app.example.com · PROJ-1, PROJ-2_` behauptet ein Deployment, das es laut PRD nie geben wird.

#### BUG-9: Sitzungs-Cookie ohne `HttpOnly`
- **Schweregrad:** Low
- **Status:** Deferred (vom Nutzer bestätigt, 2026-12-20)
- **Class:** Auth-Cookie für Skripte im Browser lesbar, obwohl kein Browser-Client es braucht
- **Kontrolle / AC:** SEC-03 (Verteidigung in der Tiefe) · AC-13
- **Sweep:** `grep -rn "httpOnly" src/lib/supabase` ergibt 0 Treffer
- **Schritte zur Reproduktion:** Anmelden und das `Set-Cookie` von `sb-…-auth-token` ansehen: `Path=/; SameSite=lax`, kein `HttpOnly`, kein `Secure`. Das ist der Standard von `@supabase/ssr`. Weil die App Supabase nur auf dem Server nutzt, wäre `HttpOnly` möglich und würde bei einer künftigen XSS-Lücke den Diebstahl der Sitzung verhindern.

## Zusammenfassung
- **Akzeptanzkriterien:** 16 von 22 bestanden, 1 mit Bug (AC-9), 5 nicht zur Laufzeit geprüft (AC-6, AC-16, AC-17, AC-21, AC-22 Teil 2). Für alle 5 gibt es eine Code-Garantie, aber keinen Laufzeit-Beleg.
- **Sonderfälle:** 3 von 6 voll geprüft (EC-3, EC-4, EC-6), 3 über Code und Unit-Test (EC-1, EC-2, EC-5).
- **Bugs:** 9 insgesamt (0 Critical, 1 High, 4 Medium, 4 Low). Open: 5 (BUG-1 bis BUG-5), Deferred: 4 (BUG-6 bis BUG-9), vom Nutzer bestätigt.
- **Sicherheit:** 14 von 22 Prüfpunkten bestanden (inkl. T6, T8, T9), 4 Befunde (BUG-1 bis BUG-4), 4 nicht geprüft (RLS direkt, Brute Force direkt gegen Supabase, Rate Limiting normaler Seiten, T7).
- **Production Ready:** **NEIN**
- **Empfehlung:** Zuerst BUG-1 beheben (High), dann `/qa` erneut. Im nächsten Lauf auch den RLS-Beleg (AC-16/17) über ein Skript nachholen, das der Nutzer selbst startet.

> „Production Ready: JA“ hieße nur: keine Critical- oder High-Bugs. Es hieße nicht, dass alles geprüft wurde. Die Punkte unter „Nicht geprüft“ bleiben offen.
