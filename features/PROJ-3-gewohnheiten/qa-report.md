# QA-Prüfbericht – PROJ-3 Gewohnheiten

**Geprüft:** 2026-12-20 (erster Lauf) · **Nachprüfung:** 2026-12-20 (nach Fix BUG-1 und BUG-2)
**App-URL:** http://localhost:3000 (`probe.kind: http`; Dev-Server des Nutzers, der schon lief)
**Prüfer:** QA Engineer (KI). Beide Läufe wurden von je drei unabhängigen `qa-engineer`-Sub-Agenten verifiziert (Abnahme, Sicherheit, Regression), die den Build nicht kannten. Zusammengeführt hat jeweils die `/qa`-Sitzung.
**Umfang dieses Laufs:** Nachprüfung in voller Breite. Der Diff berührt gemeinsamen Code (Auth, Torwache, App-Shell).

> **Umfang der Nachprüfung:** `git diff --stat 340a645..HEAD` (340a645 = Commit des ersten Berichts). Geändert hat der Fix-Commit `067ae2d` diese Produktivdateien:
> - `src/proxy.ts`
> - `src/lib/supabase/proxy.ts`
> - `src/app/(app)/layout.tsx`
> - `src/app/(app)/_components/service-unavailable.tsx` (neu)
> - `src/features/auth/auth.data.ts`
> - `src/features/auth/auth.rules.ts`
> - `src/features/auth/auth.actions.ts`
> - `src/features/auth/components/delete-account-section.tsx`
> - `src/features/habits/habits.actions.ts`
> - `src/features/habits/components/habit-list.tsx`
> - `src/features/habits/components/habit-form-dialog.tsx`
> - `src/features/habits/components/delete-habit-dialog.tsx`
>
> Geändert oder neu sind außerdem 5 Testdateien und `design.md`. `supabase/migrations` ist nicht im Diff, deshalb ist der Migrations-Durchlauf **übersprungen, unverändert seit 2026-12-20**. Den Production-Build hat `/build` unmittelbar vor diesem Lauf mit `npm run check` ausgeführt; `/qa` hat ihn nicht wiederholt.

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft belegt · `[!] NICHT GEPRÜFT` in diesem Lauf nicht prüfbar (mit Grund) · **übernommen** = Ergebnis aus dem ersten Lauf, in diesem Lauf nicht erneut ausgeführt, weil der Diff die Dateien nicht berührt

> **So wurde geprüft:**
> - **Datenbank-Nachweis:** Der Nutzer hat am 2026-12-20 (20:44 UTC) `node --env-file=.env.local scripts/qa-rls-habits.mjs` gegen das Supabase-Cloud-Projekt ausgeführt. Ergebnis: **36 von 38 bestanden.** Die Ausgabe hat er in die `/qa`-Sitzung kopiert. Unten zitiert als „DB-Skript“.
> - **Testlauf:** Die Suite lief einmal vor dem Fan-out (`npm test`, Log `qa-proj3-reverify-suite.log`): **11 Dateien, 104 Tests bestanden, 0 fehlgeschlagen.**
> - **Testkonten:** In der Nachprüfung wurden **keine Testkonten** angelegt. Alle Laufzeit-Proben liefen ohne gültige Sitzung oder mit gefälschten Sitzungscookies. Was eine echte Sitzung braucht, ist übernommen oder steht unter „Nicht geprüft“.
> - **Prüf-Definitionen:** Kein Diff an `package.json` und an der vitest-, ESLint- oder TS-Konfiguration. `.skip`, `.only` und `.todo` kommen 0-mal vor. Eine Erwartung wurde geändert: In `auth.data.test.ts` heißt es bei einem Netzfehler jetzt „nicht erreichbar“ statt `null`. Die Prüfung „kein Nutzer“ bleibt erhalten, und die Änderung ist die freigegebene BUG-2-Änderung (SEC-08, siehe BUG-2). Abgeschwächt wurde kein Test.

## Akzeptanzkriterien

#### AC-1: Dashboard mit Kopfzeile, Seitenkopf und Liste
- [x] Ohne Sitzung leiten `/` und `/einstellungen` per 307 nach `/anmelden` um (`curl -D -`, Lanes Abnahme und Regression). Das Layout zeigt `children` nur bei „angemeldet“ (`src/app/(app)/layout.tsx:22`).
- **übernommen:** Kopfzeile, Seitenkopf und Liste im angemeldeten HTML. Die Render-Logik in `habit-list.tsx:52-80` ist unverändert, der Diff betrifft nur `toggle()`.

#### AC-2: Leerzustand
- **übernommen.** `habits-empty.tsx` ist nicht im Diff.

#### AC-3: Anlegen
- [x] Code und Test: `habits.actions.ts:46-51` prüft zuerst die Sitzung, dann die Eingabe (`safeParse`), dann wird angelegt. Neu ist nur der Abbruch bei einem Ausfall vor dem Parsen. Der Test „creates with the trimmed name“ ist im Suite-Log grün.
- **übernommen:** das Anlegen zur Laufzeit mit Sitzung.

#### AC-4: Prüfung des Namens
- [x] Die Datenbank lehnt direkt eingefügte leere Namen, Namen mit Rand-Leerzeichen und Namen mit 51 Zeichen jeweils mit 23514 ab (DB-Skript `habits_name_check`, 3× PASS).
- [x] Die Server-Prüfung ist unverändert (`habits.actions.ts:49`, `:58`). Der Formular-Zweig für Feldfehler ist erhalten (`habit-form-dialog.tsx:83-84`).
- [ ] BUG-5 (Low, Deferred): besteht weiter.
- [!] Feldmeldung im Dialog: NICHT GEPRÜFT (kein Browser).

#### AC-5: Obergrenze 20
- [x] Bei `obergrenze_erreicht` bleibt der Dialog offen und zeigt einen Formularfehler (`habit-form-dialog.tsx:85-87`).
- **übernommen:** die Laufzeit mit 20 Gewohnheiten. `dashboard-header.tsx` und der Trigger sind nicht im Diff.

#### AC-6: Bearbeiten
- [x] Die Logik nach der Sitzungsprüfung ist unverändert (`habits.actions.ts:55-60`). Die Unit-Tests sind grün.
- **übernommen:** die Laufzeit mit Sitzung.

#### AC-7: Löschen mit Bestätigung
- [x] Löschen entfernt die Erledigungen mit (DB-Skript `habits_delete_cascade`: 0 Erledigungen übrig).
- [x] Bei `ok` erscheint der Toast „Gewohnheit gelöscht“ (`delete-habit-dialog.tsx:37`). „Abbrechen“ ist unverändert.
- [ ] BUG-6 (Low, Deferred): besteht weiter.
- [!] Dialog und Toast im Browser: NICHT GEPRÜFT.

#### AC-8: Abhaken und Zurücknehmen
- [x] `applyToggle` läuft vor dem Await. Den Rücksprung übernimmt `useOptimistic` (`habit-list.tsx:37-47`). Neuer Test `habit-list.test.tsx`: Die Meldung des Servers wird angezeigt, der Zielzustand wird gesendet.
- [!] „Sofort ohne Neuladen“: NICHT GEPRÜFT (kein Browser).

#### AC-9: Streak-Regel
- **übernommen.** `habits.rules.ts` ist nicht im Diff, `habits.rules.test.ts` ist im Suite-Log grün.

#### AC-10: Wochenreihe
- **übernommen.** `week-row.tsx` und `habits.rules.ts` sind nicht im Diff.

#### AC-11: Kein Zugriff auf fremde Gewohnheiten
- [x] Alle 5 Actions (`erledigungSetzen`, `gewohnheitAnlegen`, `gewohnheitBearbeiten`, `gewohnheitLoeschen`, `kontoLoeschen`) leiten ohne Cookie per 307 nach `/anmelden` um. Mit kaputtem Cookie leiten sie nach `/anmelden?grund=abgelaufen` um. Beleg: Lanes Abnahme und Sicherheit, `curl -X POST / -H "Next-Action: …"`.
- [x] Die Sitzungsprüfung ist die erste Anweisung jeder Habit-Action (`habits.actions.ts:47`, `:56`, `:65`, `:74`). Über die öffentlichen Pfade `/datenschutz` und `/anmelden` gibt es keine Wirkung.
- [x] Auch im erzwungenen Ausfall-Zweig wird nichts geschrieben: Die vier Habit-Actions antworten mit `dienst_nicht_erreichbar`, `kontoLoeschen` meldet einen Fehler (Lane Sicherheit). Der Test `habits.actions.test.ts` „changes nothing…“ belegt, dass keine Datenfunktion aufgerufen wird.
- [ ] BUG-3 und BUG-4 (Low, Deferred): bestehen weiter, nicht im Diff.
- **übernommen:** A gegen B mit zwei Sitzungen.
- [x] **Datenbank-Ebene** (DB-Skript, direkt gegen die Supabase-Schnittstelle mit zwei echten Konten A und B):
  - A liest, ändert und löscht keine Gewohnheiten oder Erledigungen von B (`habits_read_foreign`, `habits_read_all`, `habits_update_foreign`, `habits_delete_foreign`, `completions_read_foreign`, `completions_read_all`, `completions_embed`, `completions_delete_foreign`, `completions_update_foreign`: jeweils 0 Zeilen).
  - Ein gefälschter Besitzer wird abgelehnt: Gewohnheit mit `user_id` = B anlegen oder B zuschieben → 42501; Erledigung mit `user_id` = B → 42501; offene Gewohnheit von B abhaken → 23503.
  - Den Besitzer setzt die Datenbank (`habits_owner_default`).
  - Anonym: Lesen gibt 0 Zeilen, Anlegen wird mit 42501 abgelehnt, Ändern und Löschen bewirken nichts (`anon_*`).
  - Konto löschen entfernt Gewohnheiten und Erledigungen von A und lässt die 20 Gewohnheiten von B unberührt (`account_delete_cascade`, `account_delete_isolated`).
- [ ] BUG-3 (Low, Deferred): Der Seitenkanal besteht auch direkt an der Datenbank. DB-Skript `completions_no_state_oracle` → FAIL (offen 23503, erledigt 23505).
- [ ] BUG-14 (Low, Deferred, neu): Der Trigger der Obergrenze verrät, ob ein fremdes Konto voll ist. DB-Skript `limit_no_foreign_oracle` → FAIL (HT001 statt 42501).

## Grenzfälle

#### EC-1: Mehrfachklick oder zwei Tabs
- [x] Garantie erneut bestätigt: Es wird der Zielzustand gesendet (`habit-list.tsx:40`). Primärschlüssel und Schema sind nicht im Diff.
- [x] Ein zweiter Haken am selben Tag gibt 23505, und 6 gleichzeitige Haken ergeben genau 1 Zeile (DB-Skript `completions_duplicate`, `completions_duplicate_concurrent`).
- **übernommen:** die Laufzeit-Proben.

#### EC-2: Speichern schlägt fehl
- [x] **Verbindungsabbruch (BUG-1):** Alle 4 Aufrufe im Client fangen den Fehler jetzt ab, siehe BUG-1. Der Test `habit-list.test.tsx` „shows the save error when the connection drops“ ist grün; der Test ist rot auf dem alten Code.
- [x] **Ausfall des Auth-Servers (BUG-2):** `requireUser` liefert `dienst_nicht_erreichbar` mit „Konnte nicht gespeichert werden, bitte erneut versuchen“ (`habits.actions.ts:24-26`). Das erscheint als Toast (`habit-list.tsx:41`). Im erzwungenen Ausfall-Zweig antworten alle 4 Actions zur Laufzeit so (Lane Sicherheit).
- [!] Echter Verbindungsabbruch oder echter Supabase-Ausfall zur Laufzeit: NICHT GEPRÜFT (von hier nicht provozierbar, kein Browser).

#### EC-3: Liste lässt sich nicht laden
- [x] Ladefehler bei funktionierender Anmeldung: `page.tsx:16-22` ist unverändert.
- [x] Ausfall des Auth-Servers: Statt zur Anmeldung umzuleiten, zeigt die App jetzt die Kopfzeile mit dem Hinweis „Der Dienst ist gerade nicht erreichbar“ und „Erneut versuchen“. Beleg: Lane Sicherheit, `GET /` mit erzwingendem Cookie gibt 200 mit diesem Text; `layout.tsx:21`, `service-unavailable.tsx`.
- [ ] BUG-10 (Low, neu): Dabei fehlt der von EC-3 verlangte Seitenkopf.

#### EC-4: Gleichzeitig die 20. anlegen
- [x] Der Formular-Zweig ist erhalten. **übernommen:** die Laufzeit über die App.
- [x] Die 21. Gewohnheit wird auch direkt in der Datenbank mit HT001 abgelehnt. Zwei gleichzeitige Anlagen bei 19 ergeben in 3 Runden je genau eine, nie 21. Die Trigger-Funktion ist nicht direkt aufrufbar (DB-Skript `limit_21st`, `limit_concurrent_at_19`, `limit_fn_not_callable`).
- [ ] BUG-14 (Low, neu): Der im ersten Lauf vermutete Seitenkanal ist bestätigt.

#### EC-5: In einem anderen Tab gelöscht
- [x] `nicht_gefunden` erscheint im Formular als Toast und schließt den Dialog (`habit-form-dialog.tsx:80-82`). Der Test `habit-list.test.tsx` „shows the message the server returned“ ist grün.
- **übernommen:** die Laufzeit mit Sitzung.

#### EC-6: Über Mitternacht
- [x] Gestern nachtragen und morgen abhaken lehnt die Datenbank mit 42501 ab. Der Standardwert ist heute in Berlin. Eine eigene Erledigung lässt sich nicht auf gestern verschieben (DB-Skript `completions_backfill_past`, `completions_future`, `completions_today_default`, `completions_update_own`).
- **übernommen:** der Rest. Nicht im Diff.

#### EC-7: Mitten in der Woche angelegt
- **übernommen.** Nicht im Diff.

#### EC-8: Leerzeichen am Rand, doppelte Namen
- [x] `habits.schema.ts` ist nicht im Diff, `safeParse` steht in jeder Action. Unit-Test grün.

## Sicherheit

_Controls: SEC-01, SEC-02, SEC-03, SEC-05, SEC-06, SEC-08. SEC-04 ist nicht berührt (keine Datei mit Zugangsdaten im Diff), SEC-07 entfällt._

- [x] **Authentifizierung:** Ohne Cookie, mit kaputtem Cookie und mit plausiblem, aber gefälschtem Token führen `/`, `/einstellungen` und alle Actions per 307 zur Anmeldung (Lanes Sicherheit und Regression). Mit abgelaufenem Token wird das Cookie zusätzlich gelöscht (`Max-Age=0`).
- [x] **Fail-closed im Ausfall-Zweig:** Den Ausfall-Zweig kann ein Client erzwingen (BUG-9). Selbst dann gibt es weder sichtbare Inhalte noch fremde Daten noch Schreibvorgänge. Die Habit-Actions antworten mit `dienst_nicht_erreichbar`, `kontoLoeschen` löscht nichts. Auch der Weg über öffentliche Pfade an der Torwache vorbei bleibt wirkungslos. Belege: `habits.actions.ts:21-28`, `auth.actions.ts:93`, `layout.tsx:22`.
- [x] **Proxy und Layout stimmen überein:** Jede Kombination endet in einer Umleitung oder im Ausfall-Hinweis, nie im Inhalt.
  - Neuer QA-Unit-Test `src/lib/supabase/proxy.test.ts` belegt die Einordnung: Netzfehler oder 5xx gilt als „nicht erreichbar“, fehlende Sitzung oder ein 403-Token als „abgemeldet“, und einen Nutzer zusammen mit einem Fehler gibt es nie.
- [ ] BUG-8 (Low, neu): Die Inhaltssperre sitzt nur im Layout. Die Seiten laufen trotzdem und werden mit ausgeliefert.
- [ ] BUG-9 (Low, neu): Jede Exception gilt als Ausfall, deshalb lässt sich der Ausfall-Zweig per Cookie erzwingen.
- [x] **Geheimnisse:** `.next/static` enthält 0 Treffer für Server-Schlüssel. In den geänderten Client-Komponenten kommt `process.env` 0-mal vor. `git log 340a645..HEAD -p` enthält keine Tokens.
- [x] **Keine Leaks auf der Ausfall-Seite:** 0 Treffer für `TypeError`, `stack`, `access_token` und `supabase.co`. Die Seite sendet `Cache-Control: no-store` und kein `Set-Cookie`.
- [x] **Header (SEC-06)** auf der Ausfall-Antwort: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` und HSTS sind gesetzt.
- [x] **Server-Validierung (SEC-02):** `safeParse` steht weiter in allen 4 Habit-Actions.
- [x] **Keine Daten in der URL (SEC-05):** Der Diff ändert kein Formular-Markup.
- **übernommen:** XSS, SQL-Injection, CSRF, sensible Daten in Antworten, Autorisierung zwischen Nutzern auf App-Ebene.
- [x] **Datenbank-Ebene (RLS):** DB-Skript 36 von 38, alle Zugriffs- und Schreibversuche auf fremde Daten scheitern (Einzelheiten unter AC-11). Die 2 FAILs sind Zustands-Seitenkanäle ohne Zugriff: BUG-3 und BUG-14.
- [!] **Rate Limiting der Habit-Actions:** nicht umgesetzt (für das MVP optional).

**Zusammenfassung Sicherheit:** In diesem Lauf 10 Prüfungen belegt (davon Datenbank-Ebene durch das vom Nutzer ausgeführte DB-Skript), 1 NICHT GEPRÜFT (Rate Limiting). 3 neue Lows (BUG-8, BUG-9, BUG-14), kein Critical, kein High.

## Regression (PROJ-1, Approved, es gibt keine Deployed-Features)

- [x] **AC-11 (Anmelde-Umleitung):** `/`, `/einstellungen` und `/gibtsnicht` ohne Cookie geben 307 nach `/anmelden`.
- [x] **EC-3 / EC-6 (abgelaufene Sitzung):** Ein Cookie mit fremder Ref, aufgeteilte Cookies, ein gefälschtes JWT (6 Läufe) und ein abgelaufenes Token (über 10 Läufe) führen alle zu `/anmelden?grund=abgelaufen`. Die Ausfall-Abzweigung hat in keinem dieser Läufe gegriffen. Ein fremdes Cookie (`theme=dark`) führt ohne `grund` zur Anmeldung.
- [x] **AC-20 (Datenschutz öffentlich):** 200 ohne Cookie, mit gefälschtem und mit abgelaufenem Cookie.
- [x] **AC-18 (Konto löschen):** Der Test ist grün. Die Weiterleitung nach dem Erfolg geht durch den neuen `catch`, denn `unstable_rethrow` lässt Router-Fehler durch (`server-action-reducer.js:258,268`). `/anmelden?grund=geloescht` zeigt „Dein Konto wurde gelöscht.“
- [x] **EC-5 (Löschen schlägt fehl):** Die Tests sind grün, darunter der neue Fall „Auth server unreachable“, in dem nichts gelöscht wird.
- [x] **AC-14 (Abmelden):** `abmelden` und `logout-button.tsx` sind unverändert, `force-dynamic` ist erhalten.
- **übernommen:** PROJ-1 AC-1 bis AC-10, AC-13, AC-15 bis AC-17, AC-19, AC-21, AC-22, EC-1, EC-2, EC-4. Formulare, Bremse und Migrationen sind nicht im Diff.
- [!] PROJ-1 AC-12, AC-14 (Laufzeit mit Sitzung, Zurück-Taste) und AC-18 (echte Löschung): NICHT GEPRÜFT (keine Konten, kein Browser).
- [x] **Suite:** 104 von 104 bestanden, inklusive der PROJ-1-Tests.
- Außerhalb des PROJ-3-Diffs, aber dabei aufgefallen: **BUG-12 und BUG-13** (beide PROJ-1, Medium, Deferred).

## Unit-Tests

- **Neu von `/qa`:** `src/lib/supabase/proxy.test.ts`, 4 Tests zur Einordnung der Auth-Antwort an der Torwache. Die Lücke hatte die Lane Sicherheit gefunden: Diese Logik hatte keinen eigenen Test, weil `proxy.test.ts` sie nur gemockt hat. **Red-Check:** Zuerst habe ich die Einordnung umgedreht und den Nutzer trotz Fehler zurückgegeben; dabei schlugen 3 Tests fehl. Danach habe ich den Nutzer immer auf `null` gesetzt; dabei schlug auch der vierte fehl. Anschließend habe ich den Code wiederhergestellt; 4 von 4 sind grün.
- **Vom Build** (Red-Check laut Commit `067ae2d`): `habit-list.test.tsx` (neu), `auth.data.test.ts`, `proxy.test.ts`, `habits.actions.test.ts`, `auth.actions.test.ts`.
- [!] **Nicht durch Unit-Tests abgedeckt:** Das Layout im Ausfall-Zweig (`(app)/layout.tsx`) ist nur durch die Laufzeit-Probe belegt.

## E2E-Tests

- Status: **nicht ausgeführt.** Es gibt noch keine Suite (`tests/` fehlt). Für die kritischen Abläufe: `/e2e-tests`.

## Nicht geprüft in diesem Lauf

- [!] **Echter Supabase-Ausfall oder Verbindungsabbruch zur Laufzeit** (EC-2, EC-3, BUG-1, BUG-2): Von hier nicht provozierbar. Belegt sind sie durch Code, Unit-Tests und den per Cookie erzwungenen Ausfall-Zweig.
- [!] **Alles, was eine echte Sitzung braucht:** In dieser Nachprüfung wurden keine Konten angelegt. Diese Punkte sind aus dem ersten Lauf übernommen, soweit der Diff sie nicht berührt.
- [!] **Browser:** optimistische Anzeige, Rücksprung, Toasts, Dialoge, Feldmeldungen, Ausfall-Hinweis, Responsive (375 / 768 / 1440 px), Cross-Browser. Dafür `/e2e-tests` oder ein Mensch.
- [!] **PRD-Ziel „unter 2 Minuten“:** einmal von Hand mit Stoppuhr messen.
- [!] **Rate Limiting der Habit-Actions:** nicht umgesetzt, optional für das MVP.
- Beobachtet, nicht bewertet: Mit abgelaufenem Token hingen 2 von etwa 20 Anfragen rund 30 s, vermutlich beim Refresh-Aufruf zu Supabase. Das Ergebnis war jeweils richtig. Die Refresh-Logik ist nicht im Diff, und ob es schon vorher so war, ist ungeprüft.

## Gefundene Bugs

#### BUG-1: Verbindungsabbruch beim Speichern bleibt ohne Meldung
- **Severity:** Medium
- **Status:** Closed (Nachprüfung 2026-12-20)
- **Class:** Server-Action-Aufrufe im Client ohne Behandlung von Transportfehlern (das `await` der Action ohne `try`/`catch`)
- **Control / AC:** EC-2
- **Sweep:** `grep -rnE "await (erledigungSetzen|gewohnheit[A-Za-z]+|kontoLoeschen)\(" src --include=*.tsx`
  - Erster Lauf: 4 Treffer, alle unbehandelt.
  - Nachprüfung: dieselben 4 Treffer, alle innerhalb von `try` mit `unstable_rethrow` im `catch`: `habit-list.tsx:39`, `habit-form-dialog.tsx:68` (mit `finally` gegen den hängenden Ladezustand), `delete-habit-dialog.tsx:35`, `delete-account-section.tsx:31`.
- **Beleg der Schließung:** Der Test `habit-list.test.tsx` „shows the save error when the connection drops“ ist grün; auf dem alten Code ist er rot.
- **Mechanik geprüft:** Ein Transportfehler weist das Action-Promise zurück, Weiterleitungen werden weitergeworfen (`server-action-reducer.js:88-101`, `:248-268`).
- **Hinweis:** Dieselbe Fehlerart gibt es in PROJ-1 auch in Formularen, die ihre Action nicht selbst mit `await` aufrufen. Das ist BUG-12.

#### BUG-2: Bei Ausfall von Supabase landet der Nutzer auf der Anmeldeseite
- **Severity:** Medium
- **Status:** Closed (Nachprüfung 2026-12-20)
- **Class:** Ein Ausfall beim Prüfen der Sitzung sieht genauso aus wie „abgemeldet“
- **Control / AC:** EC-2, EC-3
- **Sweep:** `grep -rn "auth.getUser()" src --include=*.ts | grep -v test`
  - Nachprüfung: 2 Treffer, beide unterscheiden jetzt den Ausfall von der Abmeldung: `auth.data.ts:19` und `lib/supabase/proxy.ts:38`.
  - `grep -rn getCurrentUser src` liefert 0 Treffer.
- **Beleg der Schließung:**
  - Ein gefälschtes oder abgelaufenes Cookie leitet weiterhin zur Anmeldung um.
  - Der Ausfall-Zweig zeigt den Hinweis statt der Anmeldeseite und schreibt nichts.
  - Tests: `proxy.test.ts`, `auth.data.test.ts`, `habits.actions.test.ts`, `auth.actions.test.ts` und der neue QA-Test `lib/supabase/proxy.test.ts`.
- **Hinweis:** Die Änderung an der PROJ-1-Sitzungsprüfung hat der Nutzer am 2026-12-20 freigegeben (SEC-08). Neue Lows aus diesem Fix: BUG-8, BUG-9, BUG-10.

#### BUG-3: Abhaken einer fremden, heute erledigten Gewohnheit antwortet „ok“
- **Severity:** Low
- **Status:** Deferred
- **Class:** Ein Konfliktfehler (Unique-Verletzung 23505) gilt als Erfolg, ohne dass Existenz und Besitz der Zielzeile bestätigt sind
- **Control / AC:** SEC-03, AC-11, `design.md` („fremde und gelöschte IDs sehen gleich aus“)
- **Sweep:** `grep -rn "23505\|UNIQUE_VIOLATION" src --include=*.ts | grep -v "\.test\."` → 2 Treffer, davon die eine Verwendung in `habits.data.ts:120`
- **Schritte zur Reproduktion:**
  1. B hakt Gewohnheit X heute ab.
  2. A ruft `erledigungSetzen {"habitId":"<X>","erledigt":true}` auf. Antwort `ok`.
  3. Ist X offen oder gibt es die ID nicht, kommt `nicht_gefunden`.
- **Einordnung:** Es wird nichts verändert. Für den Angriff braucht man Bs UUID, und die wird nirgends ausgeliefert.
- **Nachtrag (DB-Skript, 2026-12-20):** Der Seitenkanal besteht auch direkt an der Datenbank. Abhaken einer offenen fremden Gewohnheit gibt 23503 (Fremdschlüssel), einer erledigten 23505 (Primärschlüssel). Die Insert-Policy prüft nur `user_id = auth.uid()` und den Tag, nicht ob die Gewohnheit dem Nutzer gehört (`20261221000001_habits.sql`, Policy „owner can complete today“). Die Behebung braucht deshalb neben `habits.data.ts` eine **neue Migration**: Die Policy muss den Besitz der Gewohnheit prüfen. Die bestehende Migration ist eingespielt und darf nicht geändert werden.
- **Zusätzlicher Sweep (Datenbank):** DB-Skript, Prüfung `completions_no_state_oracle` → muss PASS ergeben.

#### BUG-4: Listenabfrage ohne den im Design versprochenen Nutzerfilter
- **Severity:** Low
- **Status:** Deferred
- **Class:** Eine versprochene zweite Eigentümer-Sicherung (gefilterte Abfrage) fehlt, die Abfrage verlässt sich allein auf RLS
- **Control / AC:** SEC-03, AC-11, `design.md` → Behaviors & Access
- **Sweep:** `grep -c "user_id" src/features/habits/habits.data.ts` → 0. Versprochen ist der Filter nur für die Liste (`habits.data.ts:35-39`).
- **Schritte zur Reproduktion:** Code lesen. Zur Laufzeit ist das nicht sichtbar, solange RLS korrekt ist.

#### BUG-5: Name aus einem unsichtbaren Zeichen wird angenommen
- **Severity:** Low
- **Status:** Deferred
- **Class:** Die Prüfung „nicht leer“ kennt nur Leerraum, keine unsichtbaren Formatzeichen (Unicode Cf, z. B. U+200B)
- **Control / AC:** SEC-02, AC-4
- **Sweep:** `grep -rn "\.trim()" src --include=*.schema.ts` → 2 Treffer, davon betrifft 1 einen Namen (`habits.schema.ts:9`)
- **Schritte zur Reproduktion:** `gewohnheitAnlegen {"name":"\u200b","isOutdoor":false}` → `ok`.

#### BUG-6: Name im Löschdialog in „…“ statt ‚…‘
- **Severity:** Low
- **Status:** Deferred
- **Class:** Name im UI-Text mit „…“ statt der in Spec und Design festgelegten ‚…‘ zitiert
- **Control / AC:** AC-7
- **Sweep:** `grep -rnE "„(\{|\\$\{)" src --include=*.tsx` → 3 Treffer: `delete-habit-dialog.tsx` (Dialogtext) und 2 Bedienhilfe-Namen in `habit-row.tsx`
- **Schritte zur Reproduktion:** Den Löschdialog öffnen. Dort steht „Lesen“ statt ‚Lesen‘.

#### BUG-7: Zeichenzähler und Prüfung zählen unterschiedlich
- **Severity:** Low
- **Status:** Deferred
- **Class:** Der Zähler zählt UTF-16-Einheiten (`length`), Schema und Datenbank zählen Zeichen (Codepoints)
- **Control / AC:** AC-4
- **Sweep:** `grep -rnE "trim\(\)\.length" src --include=*.tsx` → 1 Treffer (`habit-form-dialog.tsx`)
- **Schritte zur Reproduktion:** 30 Emoji eingeben. Der Zähler zeigt „60/50“, das Speichern funktioniert trotzdem.

#### BUG-8: Inhaltssperre bei Ausfall nur im Layout, die Seiten laufen trotzdem
- **Severity:** Low
- **Status:** Deferred (neu in der Nachprüfung)
- **Class:** Die Zugriffsentscheidung fällt nur im Layout. Seiten-Segmente rendern in Next.js parallel und werden unabhängig davon serialisiert.
- **Control / AC:** SEC-03, `design.md` (Notiz BUG-2: „keinen geschützten Inhalt“)
- **Sweep:** `grep -L "getSessionState" "src/app/(app)/page.tsx" "src/app/(app)/einstellungen/page.tsx"` → 2 Treffer. Daten lädt nur `src/app/(app)/page.tsx`.
- **Schritte zur Reproduktion:** Das erzwingende Cookie aus BUG-9 setzen und `curl -s -b "<cookie>" http://localhost:3000/einstellungen | grep -o 'Zurück\|DeleteAccountSection'` ausführen. Beides steht im RSC-Payload, obwohl der Bildschirm nur den Hinweis zeigt.
- **Einordnung:** Daten anderer Nutzer gelangen nicht hinein, die Abfrage läuft unter RLS mit dem eigenen Cookie. Bei einem echten Teilausfall (Login-Server 5xx, Datenbank erreichbar) und einem noch gültigen Token könnten aber die **eigenen** Gewohnheiten unsichtbar im Payload stehen. Das ist nicht nachgestellt, sondern aus dem Next-Quellcode abgeleitet (`create-component-tree.js:360-435`).

#### BUG-9: Ausfall-Zweig per manipuliertem Cookie erzwingbar
- **Severity:** Low
- **Status:** Deferred (neu in der Nachprüfung)
- **Class:** Jede Exception beim Lesen der Sitzung gilt pauschal als Ausfall des Auth-Servers, auch wenn der Client sie mit seinem Cookie selbst auslöst
- **Control / AC:** SEC-03, SEC-02, EC-3
- **Sweep:** `grep -rnE -A2 "catch \{" src/lib/supabase/proxy.ts src/features/auth/auth.data.ts | grep -E "unreachable = true|status: 'nicht_erreichbar'"` → 2 Treffer (`lib/supabase/proxy.ts:43`, `auth.data.ts:23`)
- **Schritte zur Reproduktion:**
  ```
  N=sb-<projekt-ref>-auth-token
  V="base64-$(printf '%s' '{"access_token":"x","refresh_token":"y","expires_at":9999999999,"user":"x"}' | base64 -w0 | tr '+/' '-_' | tr -d '=')"
  curl -i -b "$N=$V" http://localhost:3000/
  ```
  Ergebnis: 200 mit „Der Dienst ist gerade nicht erreichbar“ statt 307 nach `/anmelden?grund=abgelaufen`.
- **Einordnung:** Kein Zugriff, keine Daten, Schreibaufrufe werden abgelehnt. Wer ein beschädigtes Cookie hat, sieht aber dauerhaft den Ausfall-Hinweis statt der Anmeldeseite. Heraus kommt man über „Abmelden“ oder `/anmelden`.

#### BUG-10: Bei Ausfall des Auth-Servers fehlt der Seitenkopf
- **Severity:** Low
- **Status:** Deferred (neu in der Nachprüfung)
- **Class:** Die Ausfall-Darstellung auf Layout-Ebene verdrängt die Seitenstruktur, die die Spec vorschreibt
- **Control / AC:** EC-3 („Kopfzeile und Seitenkopf bleiben nutzbar“)
- **Sweep:** `grep -rn "<ServiceUnavailable />" src --include=*.tsx` → 1 Treffer (`src/app/(app)/layout.tsx:21`)
- **Schritte zur Reproduktion:** Den Auth-Server blockieren oder das Cookie aus BUG-9 setzen, dann `/` öffnen. „Heute“, das Datum und der Zähler fehlen. Statt „Deine Gewohnheiten konnten nicht geladen werden“ erscheint „Der Dienst ist gerade nicht erreichbar …“. Workaround: „Erneut versuchen“.

#### BUG-11: Meldung bei Verbindungsabbruch behauptet „nichts gelöscht“
- **Severity:** Low
- **Status:** Deferred (neu in der Nachprüfung)
- **Class:** Die Fehlermeldung bei einem Transportfehler behauptet ein Ergebnis auf dem Server, das der Client nicht kennen kann
- **Control / AC:** PROJ-1 EC-5 (über BUG-1 berührt)
- **Sweep:** `grep -rn "unstable_rethrow(error)" -A2 src --include=*.tsx` → 4 Treffer. Ausdrücklich „nichts gelöscht“ behauptet nur `delete-account-section.tsx:37` (`AUTH_MESSAGES.loeschen_fehlgeschlagen`).
- **Schritte zur Reproduktion:** Code lesen. Kommt die Anfrage an, geht aber die Antwort verloren, ist das Konto gelöscht, obwohl „Es wurde nichts gelöscht“ erscheint. Ein erneuter Versuch führt dann zu `/anmelden?grund=abgelaufen`.

#### BUG-12: Anmelden, Registrieren und Abmelden ohne Behandlung von Transportfehlern (PROJ-1)
- **Severity:** Medium
- **Status:** Deferred (neu in der Nachprüfung; betrifft den Vertrag von PROJ-1)
- **Class:** Server-Action-Aufrufe im Client ohne Behandlung von Transportfehlern. Dieselbe Klasse wie BUG-1, aber über `useActionState` bzw. `action={…}` statt über ein eigenes `await`.
- **Control / AC:** PROJ-1 EC-2
- **Sweep:** `grep -rnE "useActionState<[^>]*>\((anmelden|registrieren)|action=\{abmelden\}" src --include=*.tsx` → 3 Treffer (`login-form.tsx:24`, `signup-form.tsx:21`, `logout-button.tsx:8`). Außerdem `find src/app -name error.tsx -o -name global-error.tsx` → 0.
- **Schritte zur Reproduktion:** In den DevTools „Offline“ einstellen und das Anmeldeformular absenden. Es erscheint der Standard-Fehler von Next.js statt einer Meldung im Formular.
- **Hinweis:** Das ist kein Fehler in diesem Diff. Die Behebung gehört zu `/build PROJ-1` (PROJ-1 geht dafür auf In Review zurück).

#### BUG-13: Abmelden während eines Auth-Ausfalls meldet nicht ab (PROJ-1)
- **Severity:** Medium
- **Status:** Deferred (neu in der Nachprüfung; betrifft den Vertrag von PROJ-1)
- **Class:** Beim Abmelden hängt das Löschen der lokalen Sitzung am Erfolg des Server-Aufrufs (`signOut` mit `scope: 'global'`)
- **Control / AC:** PROJ-1 AC-14, SEC-03
- **Sweep:** `grep -rn "auth.signOut(" src --include=*.ts | grep -v test` → 1 Treffer (`auth.data.ts`)
- **Schritte zur Reproduktion:** Offline-Probe der Lane Abnahme (`signoutprobe.mjs`): `signOut` meldet `AuthRetryableFetchError`, das Session-Cookie wird nicht gelöscht. `abmelden` leitet trotzdem nach `/anmelden` um. Nach der Erholung ist der Nutzer beim nächsten Aufruf von `/` wieder angemeldet, auf einem geteilten Gerät ein Risiko.
- **Hinweis:** Das ist kein Fehler in diesem Diff. Der BUG-2-Fix macht den Weg aber sichtbarer, denn die Kopfzeile mit „Abmelden“ erscheint jetzt gerade während eines Ausfalls. Die Behebung gehört zu `/build PROJ-1`.

#### BUG-14: Obergrenze verrät, ob ein fremdes Konto voll ist
- **Severity:** Low
- **Status:** Deferred (neu, vom DB-Skript bestätigt)
- **Class:** Eine Datenbankprüfung (Trigger vor dem Einfügen) läuft vor der Besitzprüfung durch RLS und antwortet anhand fremder Daten. Dieselbe Klasse wie der DB-Teil von BUG-3.
- **Control / AC:** SEC-03, AC-11, EC-4
- **Sweep:** `grep -n "security definer" supabase/migrations/20261221000001_habits.sql` → 1 Treffer (`enforce_habit_limit`, Zeile 68). Außerdem das DB-Skript, Prüfung `limit_no_foreign_oracle` → muss PASS ergeben.
- **Schritte zur Reproduktion:** B hat 20 Gewohnheiten. A fügt direkt `habits {name, user_id: <B>}` ein. Antwort `HT001` (Obergrenze) statt `42501` (RLS). Hat B weniger als 20, kommt `42501`.
- **Einordnung:** Nichts wird angelegt. Man braucht Bs Nutzer-ID, und die liefert die App nirgends aus. Die Behebung ist eine neue Migration: Der Trigger lehnt mit 42501 ab, wenn `new.user_id` nicht `auth.uid()` ist, bevor er zählt.

## Entscheidung

**Kein Critical, kein High. BUG-1 und BUG-2 sind geschlossen.** Die Laufzeit-Kriterien sind über Server Actions und gerendertes HTML geprüft: im ersten Lauf mit Sitzung, in der Nachprüfung ohne Sitzung und mit gefälschten Cookies. Die übernommenen Ergebnisse stehen. Kein Bug ist mehr `Open`.

Die Nachprüfung hat 6 neue Befunde ergeben: BUG-8 bis BUG-11 (Low) und BUG-12, BUG-13 (Medium, PROJ-1). Nach der Regel für Nachprüfungen sind sie `Deferred` und lösen keine neue Runde aus.

**Verdikt: bereit. PROJ-3 → Approved.** Der von der PRD verlangte Nachweis auf Datenbank-Ebene liegt vor (DB-Skript, 36 von 38): Ein Nutzer kann fremde Gewohnheiten weder lesen noch ändern. Die 2 FAILs sind Seitenkanäle ohne Zugriff (BUG-3, BUG-14, beide Low, Deferred). Offen bleiben die übrigen Punkte unter „Nicht geprüft“.

**Entscheidung des Nutzers (erster Lauf, 2026-12-20):** BUG-1 und BUG-2 jetzt beheben (`Open`), BUG-3 bis BUG-7 später (`Deferred`).
