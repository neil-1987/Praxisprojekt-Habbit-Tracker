# QA-Prüfbericht – PROJ-3 Gewohnheiten

**Geprüft:** 2026-12-20
**App-URL:** http://localhost:3000 (`probe.kind: http`; Dev-Server des Nutzers, der schon lief)
**Prüfer:** QA Engineer (KI). Verifiziert von drei unabhängigen `qa-engineer`-Sub-Agenten (Abnahme, Sicherheit, Regression), die den Build nicht kannten. Zusammengeführt von der `/qa`-Sitzung.
**Umfang:** vollständig (erster Lauf)

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft belegt · `[!] NICHT GEPRÜFT` in diesem Lauf nicht prüfbar (mit Grund)

> **So wurde geprüft:**
> - **Kein Browser:** Die Lanes haben die Server Actions so aufgerufen wie der Browser (`Next-Action`-Header, IDs aus `.next/dev/server/server-reference-manifest.json`). Danach haben sie das servergerenderte HTML von `/` gelesen.
> - **Testkonten:** Insgesamt 5 Registrierungen (Abnahme 2, Sicherheit 2, Regression 1). Alle Testkonten wurden über die App wieder gelöscht.
> - **Testlauf:** Die Suite lief einmal vor dem Fan-out (`npm test`, Log `qa-proj3-suite.log`): **10 Dateien, 98 Tests bestanden, 0 fehlgeschlagen.**
> - **Direkter Datenbankzugriff:** Mit der Sitzung eines Nutzers gegen die Daten eines anderen braucht es den anon-Key. Den hat der Prüfer nicht. Dafür hat die Sicherheits-Lane `scripts/qa-rls-habits.mjs` geschrieben. Es ist **noch nicht ausgeführt** (siehe „Nicht geprüft“).

## Akzeptanzkriterien

#### AC-1: Dashboard mit Kopfzeile, Seitenkopf und Liste
- [x] Kopfzeile, Seitenkopf und Liste stimmen. Beleg: Lane Abnahme, angemeldetes `GET /`.
  - Kopfzeile: Logo `href="/"`, „Einstellungen“, „Abmelden“. Dieselbe Kopfzeile auf `/einstellungen`. Code: `src/app/(app)/_components/app-header.tsx:14-26`.
  - Seitenkopf: `<h1>Heute</h1>`, „Sonntag, 20. Dezember · 4 von 4 noch offen“. Nach dem Abhaken aller vier steht dort „Alles erledigt“.
  - Zeilen in Anlegereihenfolge (`habits.data.ts:38-39`), je mit Checkbox, Name, Chip „Draußen“, Streak und 7 Wochenpunkten.

#### AC-2: Leerzustand
- [x] Ein frisches Konto sieht „Du hast noch keine Gewohnheiten. Leg deine erste an!“ und „Erste Gewohnheit anlegen“. Im Kopf gibt es keinen zweiten primären Button. Beleg: Lane Abnahme, `GET /` (`habits-empty.tsx:8-13`).

#### AC-3: Anlegen
- [x] `gewohnheitAnlegen {"name":"Joggen","isOutdoor":true}` gibt `ok`. Die Gewohnheit steht danach am Ende der Liste, offen, mit Streak 0 und Chip „Draußen“. Ein Name mit 50 Zeichen geht ebenfalls. Beleg: Lane Abnahme.

#### AC-4: Prüfung des Namens
- [x] Anlegen und Bearbeiten mit `""`, `"    "` oder 51 Zeichen geben `ungueltige_eingabe` mit „Bitte gib einen Namen ein“ bzw. „Höchstens 50 Zeichen“. Gespeichert wird nichts. Beleg: Lanes Abnahme und Sicherheit.
  - Zusätzlich prüft die Datenbank mit CHECK (`20261221000001_habits.sql:21`).
- [ ] BUG-5 (Low): Ein Name aus einem einzigen Zero-Width-Space wird angenommen.
- [!] Ob die Feldmeldung im Dialog sichtbar ist: NICHT GEPRÜFT (kein Browser).

#### AC-5: Obergrenze 20
- [x] Bei 20 Gewohnheiten rendert der Server `<button … disabled aria-describedby="habit-limit-hint">` und den Hinweis `<p id="habit-limit-hint">` „Maximal 20 Gewohnheiten“. Beleg: Lane Abnahme, `dashboard-header.tsx:28-36`.
  - Im HTML steht die Zahl zwischen React-Kommentaren. Deshalb hat ein wörtlicher grep der Sicherheits-Lane den Text nicht gefunden.
- [x] Die 21. Gewohnheit über die Action gibt `obergrenze_erreicht` mit der Meldung „Maximal 20 Gewohnheiten“. Beleg: Lanes Abnahme und Sicherheit.

#### AC-6: Bearbeiten
- [x] Bearbeiten einer heute erledigten Gewohnheit (`"  Buch lesen "`, Draußen an) gibt `ok`. Danach: Name „Buch lesen“, Draußen an, Erledigung von heute erhalten, Streak 1, Platz unverändert. Beleg: Lane Abnahme (`habits.data.ts:87`).

#### AC-7: Löschen mit Bestätigung
- [x] Löschen gibt `ok`, die Gewohnheit ist weg. Beleg: Lane Abnahme.
- [x] Die Erledigungen sind mitgelöscht. Indirekter Beleg: Zurücknehmen derselben ID gibt danach `nicht_gefunden`. Mechanismus: FK mit „mitlöschen“ (`habits.sql:99-100`).
- [x] „Abbrechen“ löscht nichts, denn es ist `AlertDialogCancel` ohne Action (`delete-habit-dialog.tsx:48`).
- [ ] BUG-6 (Low): Der Dialogtext setzt den Namen in „…“. Die Spec verlangt ‚…‘.
- [!] Dialog und Toast im Browser: NICHT GEPRÜFT.

#### AC-8: Abhaken und Zurücknehmen
- [x] Serverseite geprüft. Beleg: Lane Abnahme.
  - `erledigungSetzen {erledigt:true}` gibt `ok`. Danach: Checkbox an, Streak 1, Wochenpunkt So „heute, erledigt“, „1/7“, Kopf „3 von 4 noch offen“, Zeile bleibt auf Platz 1.
  - `{erledigt:false}` setzt alles zurück.
- [!] „Sofort ohne Neuladen“ (optimistische Anzeige, `habit-list.tsx:23-40`): NICHT GEPRÜFT (kein Browser).

#### AC-9: Streak-Regel
- [x] Unit-Tests aus `habits.rules.test.ts` sind im Suite-Log grün: Mo–Mi erledigt und Do offen → 3, nach dem Do-Haken → 4, am Fr nach offenem Do → 0. Dazu Mitternacht in Berlin, die Wochengrenze und die Zeitumstellung.
- [x] Zur Laufzeit: Streak 0 → 1 beim Abhaken und 1 → 0 beim Zurücknehmen (Lane Abnahme).

#### AC-10: Wochenreihe
- [x] 7 Punkte Mo–So mit Bedienhilfe-Texten („Montag: ohne Wertung“ … „Sonntag: heute, erledigt“) und „x/7 diese Woche“. Beleg: Lane Abnahme, `GET /`.
- [x] Die Zustände „erledigt“ und „verpasst“ belegen Unit-Tests.
- [x] Nicht anklickbar: Die Punkte sind `span role="img"` ohne Handler (`week-row.tsx:32-37`). Die Datenbank erlaubt ohnehin nur „heute“.
- [!] Farben und Hervorhebung: NICHT GEPRÜFT (kein Browser).

#### AC-11: Kein Zugriff auf fremde Gewohnheiten
- [x] **App-Ebene** (Lanes Abnahme und Sicherheit, je zwei Konten A und B):
  - Bs Dashboard enthält keine Daten von A, As Dashboard keine IDs von B.
  - Mit As Sitzung gegen Bs IDs geben Bearbeiten, Löschen und Zurücknehmen `nicht_gefunden`. Bs Daten sind danach unverändert.
- [x] Ohne Sitzung leiten alle Actions per 307 nach `/anmelden` um. Über öffentliche Routen gibt es `{}` ohne Wirkung, weil `requireUser` in jeder Action steht (`habits.actions.ts:17-20`).
- [x] Ein gefälschtes Auth-Cookie führt zu 307 `?grund=abgelaufen`. Ein fremder `Origin` wird abgelehnt („Invalid Server Actions request“).
- [ ] BUG-3 (Low): Abhaken einer fremden, heute erledigten Gewohnheit gibt `ok` statt `nicht_gefunden`. Das verrät den Erledigt-Zustand, verändert aber nichts.
- [ ] BUG-4 (Low): Die Listenabfrage hat nicht den im Design versprochenen zusätzlichen Nutzerfilter.
- [!] **Datenbank-Ebene** (Supabase-Schnittstelle direkt, anonym, Nachtragen, gefälschter Besitzer, Kaskade): NICHT GEPRÜFT. Prüfer haben keinen anon-Key. Das Skript `scripts/qa-rls-habits.mjs` muss der Nutzer ausführen. Code gelesen, ohne als bestanden zu zählen: RLS ist auf beiden Tabellen aktiv, alle Policies gelten `to authenticated` mit `auth.uid() = user_id`, für `anon` gibt es keine Policy (`habits.sql:34-56, 109-130`).

## Grenzfälle

#### EC-1: Mehrfachklick oder zwei Tabs
- [x] Garantie belegt:
  - Primärschlüssel `(habit_id, completed_on)` in `habits.sql:97`.
  - Die Action sendet den Zielzustand (`habits.schema.ts:20-23`).
  - Next arbeitet Actions pro Tab nacheinander ab (`next/dist/client/components/app-router-instance.js:142-166`).
- [x] Laufzeit: 2× „erledigt“ ergibt eine Zeile. Die Folge true, true, false, false, true endet auf erledigt. 40 schnelle Wechsel geben 40× 200 mit konsistentem Endzustand.
- Hinweis, kein Bug: Bei echt gleichzeitigen Anfragen aus zwei Tabs gewinnt die zuletzt **ankommende** Anfrage. `design.md` nimmt das bewusst in Kauf.

#### EC-2: Speichern schlägt fehl
- [x] Teilausfall (Auth erreichbar, Schreiben scheitert) liefert `dienst_nicht_erreichbar` mit Toast. Belege: Unit-Test `habits.actions.test.ts`, `habit-list.tsx:39`.
- [ ] BUG-1 (Medium): Bei echtem Verbindungsabbruch erscheint kein Toast, und der Dialog bleibt gesperrt.
- [ ] BUG-2 (Medium): Ist Supabase nicht erreichbar, landet der Nutzer auf der Anmeldeseite („Bitte melde dich erneut an“) statt Rücksprung plus Meldung.

#### EC-3: Liste lässt sich nicht laden
- [x] Der Fehlerpfad ist gebaut: Seitenkopf ohne Zähler plus Hinweisbox mit „Erneut versuchen“ (`page.tsx:16-22`, `habits-error.tsx`, Unit-Test `habits.data.test.ts`).
- [ ] BUG-2 (Medium, gleiche Ursache): Fällt Supabase ganz aus, leiten Proxy und Layout vorher zur Anmeldung um. Die Hinweisbox erscheint nie.
- [!] Laufzeit: Ein Ladefehler bei funktionierender Anmeldung ist von hier nicht auslösbar.

#### EC-4: Gleichzeitig die 20. anlegen
- [x] Laufzeit: Bei 19 Gewohnheiten 4 parallele Anlagen → 1× `ok`, 3× `obergrenze_erreicht`, Endstand 20 (Lane Abnahme). Bei 18 Gewohnheiten: 2× `ok`, 2× abgelehnt, Endstand 20 (Lane Sicherheit).
- [x] Garantie: Der Trigger `enforce_habit_limit` sperrt das Profil (`for update`) und lehnt mit `HT001` ab (`habits.sql:65-86`). Das Profil existiert immer (Trigger aus PROJ-1, keine Delete-Policy).
- [!] Möglicher Seitenkanal: Der Trigger könnte bei einer gefälschten fremden `user_id` vor der RLS-Prüfung zählen. NICHT GEPRÜFT, Skript-Prüfung `limit_no_foreign_oracle`.

#### EC-5: In einem anderen Tab gelöscht
- [x] Nach dem Löschen geben Abhaken, Zurücknehmen, Bearbeiten und erneutes Löschen alle `nicht_gefunden` mit „Diese Gewohnheit gibt es nicht mehr“. Es wird nichts angelegt. Die Antwort enthält den neu aufgebauten Baum (`revalidatePath`). Beleg: Lane Abnahme.

#### EC-6: Über Mitternacht
- [x] Garantie: Den Tag setzt die Datenbank (`habits.sql:94`), und RLS erlaubt Anlegen und Löschen nur für heute (`:116-130`). Ein mitgeschickter Tag wird ignoriert (Laufzeit, Lane Sicherheit). Die Seite berechnet „heute“ pro Anfrage (`page.tsx:13`).
- [x] Unit-Tests für 23:59 gegenüber 00:01 Berlin.
- [!] Ein echter Mitternachtswechsel ist zeitabhängig und nicht auslösbar.

#### EC-7: Mitten in der Woche angelegt
- [x] Laufzeit: Eine am Sonntag angelegte Gewohnheit zeigt Mo–Sa „ohne Wertung“. Unit-Tests decken die Tage vor dem Anlegen und die Streak über die Wochengrenze ab.

#### EC-8: Leerzeichen am Rand, doppelte Namen
- [x] `"  Lesen  "` wird als „Lesen“ gespeichert. Ein zweites „Lesen“ ist erlaubt. Tabs und NBSP am Rand werden ebenfalls entfernt. Beleg: Lane Abnahme, `habits.schema.ts:9`, DB-CHECK `habits.sql:21`.

#### Zusätzliche Grenzfälle
- [ ] BUG-5 (Low): Ein unsichtbarer Name (U+200B) wird angenommen.
- [ ] BUG-7 (Low): Der Zeichenzähler im Dialog zählt UTF-16-Einheiten, die Prüfung zählt Zeichen. 30 Emoji werden angenommen, der Zähler zeigt aber „60/50“.
- [x] Zusatzfelder (`user_id`, `id`, `created_at`, `completed_on`) werden verworfen. Besitzer und Tag kommen aus der Datenbank. Beleg: Lane Sicherheit.

## Sicherheit

_Controls: SEC-01, SEC-02, SEC-03, SEC-05, SEC-06, SEC-08. SEC-04 entfällt, weil PROJ-3 keine Zugangsdaten prüft. SEC-07 entfällt, weil es keine Modell-Integration gibt._

- [x] **Authentifizierung:** Ohne Sitzung leiten `/` und alle Actions per 307 nach `/anmelden` um. Über öffentliche Routen gibt es `{}` ohne Wirkung (`src/proxy.ts`, `habits.actions.ts:17-20`).
- [x] **Autorisierung auf App-Ebene:** Fremde IDs geben `nicht_gefunden`, fremde Daten bleiben unverändert. Siehe AC-11, mit BUG-3 und BUG-4 als Lows.
- [!] **Autorisierung auf Datenbank-Ebene:** NICHT GEPRÜFT. Das Skript `scripts/qa-rls-habits.mjs` steht bereit (26 Prüfungen).
- [x] **XSS:** `<script>` und `<img onerror>` in Namen werden escaped gerendert. `dangerouslySetInnerHTML` kommt 0× vor. Beleg: Lane Sicherheit.
- [x] **SQL-Injection:** Eine SQL-Nutzlast im Namen wird als Text gespeichert. `' or 1=1--` als ID gibt `ungueltige_eingabe`. Es gibt nur den Query-Builder.
- [x] **Server-Validierung:** Jede Action prüft mit `safeParse`. 9 manipulierte Eingaben wurden alle abgelehnt.
- [x] **CSRF:** Ein fremder `Origin` gibt 500 „Invalid Server Actions request.“, nichts wird geändert.
- [!] **Rate Limiting der Habit-Actions:** nicht umgesetzt (optional für das MVP). 40 schnelle Anfragen gaben 40× 200. Begrenzt ist nur die Anzahl (20).
- [x] **Brute Force, Enumeration, Massen-Registrierung:** nicht anwendbar, PROJ-3 hat keinen Pfad mit Zugangsdaten. Die einzige `[user]`-Aufgabe (T5) ist abgehakt und liegt auf keinem solchen Pfad.
- [x] **Geheimnisse im Bundle:** 24 Chunks und `.next/static` enthalten 0 Treffer für Server-Schlüssel und auch keinen anon-Key. `git log --all -p` enthält keine echten Werte.
- [x] **Sensible Daten in Antworten:** Dashboard und Action-Antworten enthalten 0× E-Mail, `user_id`, Tokens oder Zeitstempel. Die Props sind nur `id`, `name`, `isOutdoor`, `createdOn`, `completedDays`.
- [x] **Keine Daten in der URL:** Das Formular nutzt `method="post"` mit `handleSubmit` (`habit-form-dialog.tsx`).
- [x] **Header:** `X-Frame-Options`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, HSTS auf `/` und auf den Action-Antworten.

**Zusammenfassung Sicherheit:** 11 Prüfungen belegt, 3 NICHT GEPRÜFT (Datenbank-Ebene, Rate Limiting, Seitenkanal des Triggers). Gefunden wurden 2 Lows (BUG-3, BUG-4), kein Critical, kein High.

## Regression (PROJ-1, Approved, es gibt keine Deployed-Features)

- [x] PROJ-1-Code ist unverändert: `git diff 3156932..HEAD` auf `src/features/auth`, `src/proxy.ts`, `src/lib`, `next.config.ts` und die PROJ-1-Migrationen ist leer.
- [x] **AC-1 bis AC-4, AC-7, AC-8, AC-11, AC-12, AC-14, AC-15, AC-18, AC-20, EC-3, EC-4, EC-6 und die Header** sind per Server Action und HTTP geprüft (Lane Regression). Besonders:
  - AC-15: Die Kopfzeile auf `/` enthält „Einstellungen“ und „Abmelden“.
  - AC-18: Konto löschen mit vorhandener Gewohnheit und Erledigung lief fehlerfrei durch. Das belegt die Kaskade, denn ohne sie wäre `delete from auth.users` am Fremdschlüssel gescheitert. Kontrollsweep: `grep "references auth.users" … | grep -vc "on delete cascade"` = 0.
- [x] AC-13 (dauerhaftes Cookie) und AC-19 (Dialogtext) sind im Code bzw. per Cookie-Header belegt.
- [!] AC-5, AC-10, EC-1 und die Neuregistrierung aus AC-22: NICHT GEPRÜFT, das Registrierungs-Kontingent war aufgebraucht.
- [!] AC-6, AC-16, AC-17, AC-21: NICHT GEPRÜFT, kein Datenbankzugriff. Der Code ist unverändert.
- [!] AC-9: NICHT GEPRÜFT, die gemeinsame Anmeldebremse sollte nicht ausgelöst werden.
- [!] EC-2, EC-5: Ausfall bzw. Fehler sind nicht provozierbar.
- [x] **Suite:** 98 von 98 bestanden, inklusive der PROJ-1-Tests.

## Unit-Tests

Neue Unit-Tests hat `/qa` nicht geschrieben. Die isolierte Logik ist schon abgedeckt:
- `habits.rules.test.ts` (16 Tests), `habits.schema.test.ts` (6), `habits.data.test.ts` (14), `habits.actions.test.ts` (11)
- Jede dieser Dateien war im Build einmal absichtlich rot (`design.md` → Notizen aus `/build`).
- Hooks oder weitere reine Funktionen ohne Tests gibt es in PROJ-3 nicht.

## E2E-Tests

- Status: **nicht ausgeführt.** Es gibt noch keine Suite (`tests/` fehlt). Für die kritischen Abläufe: `/e2e-tests`.

## Nicht geprüft in diesem Lauf

- [!] **AC-11 auf Datenbank-Ebene** samt Nachtragen, gefälschtem Besitzer, Kaskade und Seitenkanal des Triggers. Der Nutzer führt dafür `node --env-file=.env.local scripts/qa-rls-habits.mjs` aus.
  - Das Skript legt 2 Testkonten an und löscht sie wieder.
  - **Erst ab ca. 1 Stunde nach diesem Lauf**, weil das Registrierungs-Kontingent (5 pro Stunde) durch die Lanes verbraucht ist.
  - Die PRD verlangt diesen Nachweis als Erfolgskriterium.
- [!] **Browser:** optimistische Anzeige (AC-8), Rücksprung und Toast (EC-2), Dialoge, Feldmeldungen, Fokus, Farben der Wochenpunkte, Responsive (375 / 768 / 1440 px), Cross-Browser. Dafür `/e2e-tests` oder ein Mensch.
- [!] **PRD-Ziel „Registrierung bis erste abgehakte Gewohnheit unter 2 Minuten“:** einmal von Hand mit Stoppuhr messen.
- [!] **Zeitabhängiges:** echter Mitternachtswechsel (EC-6), Ladefehler bei funktionierender Anmeldung (EC-3).
- [!] **Rate Limiting der Habit-Actions:** nicht umgesetzt, optional für das MVP.

## Gefundene Bugs

#### BUG-1: Verbindungsabbruch beim Speichern bleibt ohne Meldung
- **Severity:** Medium
- **Status:** Open
- **Class:** Server-Action-Aufrufe im Client ohne Behandlung von Transportfehlern (das `await` der Action ohne `try`/`catch`)
- **Control / AC:** EC-2
- **Sweep:** `grep -rnE "await (erledigungSetzen|gewohnheit[A-Za-z]+|kontoLoeschen)\(" src --include=*.tsx` → 4 Treffer:
  - PROJ-3: `habit-list.tsx:38`, `habit-form-dialog.tsx:65`, `delete-habit-dialog.tsx:33`
  - PROJ-1: `auth/components/delete-account-section.tsx:29`. Gleiche Klasse, aber außerhalb des PROJ-3-Vertrags.
- **Schritte zur Reproduktion:** In den DevTools auf „Offline“ stellen und ein Kästchen anklicken. Es erscheint kein Toast „Konnte nicht gespeichert werden …“. Im Anlegen-Dialog bleibt `pending` gesetzt, und der Dialog lässt sich nicht mehr schließen (`habit-form-dialog.tsx:33`).
- **Erwartet:** Das Kästchen springt zurück, und die Meldung erscheint.

#### BUG-2: Bei Ausfall von Supabase landet der Nutzer auf der Anmeldeseite
- **Severity:** Medium
- **Status:** Open
- **Class:** Ein Ausfall beim Prüfen der Sitzung sieht genauso aus wie „abgemeldet“
- **Control / AC:** EC-2, EC-3 (berührt die bewusste „sicher geschlossen“-Entscheidung aus PROJ-1)
- **Sweep:** `grep -rn "auth.getUser()" src --include=*.ts | grep -v test` → 2 Treffer: `src/features/auth/auth.data.ts:13`, `src/lib/supabase/proxy.ts:34`
- **Schritte zur Reproduktion:** Das Supabase-Projekt pausieren oder blockieren, dann `/` öffnen oder abhaken. Ergebnis: `/anmelden?grund=abgelaufen` mit „Bitte melde dich erneut an“, statt Hinweisbox mit „Erneut versuchen“ (EC-3) bzw. Rücksprung mit Meldung (EC-2).
- **Hinweis:** Die Behebung ändert die Sitzungsprüfung von PROJ-1. „Sicher geschlossen“ bleibt erhalten: Bei einem Ausfall gibt es keinen Zugang, nur die Meldung „Dienst nicht erreichbar“ statt der Anmeldeseite. **Der Nutzer hat dieser Änderung am 2026-12-20 zugestimmt (SEC-08).**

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
- **Einordnung:** Es wird nichts verändert. Für den Angriff braucht man Bs UUID, und die wird nirgends ausgeliefert. Die Lane Abnahme stufte das als Medium ein, die Lane Sicherheit als Low. Übernommen ist Low, weil es ohne fremde UUID nicht auslösbar ist.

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
- **Sweep:** `grep -rn "\.trim()" src --include=*.schema.ts` → 2 Treffer. Davon betrifft 1 einen Namen: `habits.schema.ts:9`. Der zweite ist die E-Mail in `auth.schema.ts:10`, die der E-Mail-Validator ohnehin absichert.
- **Schritte zur Reproduktion:** `gewohnheitAnlegen {"name":"\u200b","isOutdoor":false}` → `ok`. Es entsteht eine Zeile mit unsichtbarem Namen.

#### BUG-6: Name im Löschdialog in „…“ statt ‚…‘
- **Severity:** Low
- **Status:** Deferred
- **Class:** Name im UI-Text mit „…“ statt der in Spec und Design festgelegten ‚…‘ zitiert
- **Control / AC:** AC-7
- **Sweep:** `grep -rnE "„(\{|\\$\{)" src --include=*.tsx` → 3 Treffer:
  - `delete-habit-dialog.tsx:45` (Dialogtext, von der Spec gefordert)
  - `habit-row.tsx:28` und `:48` (Bedienhilfe-Namen; das Design schreibt dort ebenfalls ‚…‘)
- **Schritte zur Reproduktion:** Den Löschdialog öffnen. Dort steht „Lesen“ statt ‚Lesen‘.

#### BUG-7: Zeichenzähler und Prüfung zählen unterschiedlich
- **Severity:** Low
- **Status:** Deferred
- **Class:** Der Zähler zählt UTF-16-Einheiten (`length`), Schema und Datenbank zählen Zeichen (Codepoints)
- **Control / AC:** AC-4
- **Sweep:** `grep -rnE "trim\(\)\.length" src --include=*.tsx` → 1 Treffer (`habit-form-dialog.tsx`)
- **Schritte zur Reproduktion:** 30 Emoji eingeben. Der Zähler zeigt „60/50“, das Speichern funktioniert trotzdem.

## Entscheidung

**Kein Critical, kein High.** Die Laufzeit-Kriterien sind über die Server Actions und das gerenderte HTML geprüft. Zwei Mediums (BUG-1, BUG-2) sind `Open`, deshalb bleibt PROJ-3 auf **In Review**.

Offen und für das PRD-Erfolgskriterium nötig ist außerdem der Nachweis auf Datenbank-Ebene (Skript `qa-rls-habits.mjs`, siehe oben).

**Entscheidung des Nutzers (2026-12-20):** Vorschlag bestätigt. BUG-1 und BUG-2 werden jetzt behoben (`Open`), BUG-3 bis BUG-7 später (`Deferred`).
