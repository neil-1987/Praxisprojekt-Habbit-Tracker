# QA-Prüfbericht – PROJ-2 Wetter-Integration

**Geprüft:** 2026-12-21 (erster Lauf)
**App-URL:** http://localhost:3000 (`probe.kind: http`; Dev-Server des Nutzers, der bereits lief und den aktuellen Stand `8b983a2` ausliefert)
**Prüfer:** QA Engineer (KI). Geprüft haben drei unabhängige `qa-engineer`-Sub-Agenten, die den Build nicht kannten: Abnahme (Schritt 2), Sicherheit (Schritt 3) und Regression (Schritt 4/5). Zusammengeführt hat die `/qa`-Sitzung.
**Umfang:** `full` (erster `/qa`-Lauf für PROJ-2)

> Legende: `[x]` in diesem Lauf geprüft (mit Beleg) · `[ ] BUG` als fehlerhaft belegt · `[!] NICHT GEPRÜFT` in diesem Lauf nicht prüfbar (mit Grund)

> **So wurde geprüft:**
> - **Testlauf:** Die Suite lief einmal vor dem Fan-out (`npm test`, Log `qa-proj2-suite.log`): **17 Dateien, 205 Tests bestanden, 0 fehlgeschlagen.** Die Lanes haben diesen Lauf zitiert und höchstens Einzeldateien zur Gegenprobe gestartet (z. B. `npx vitest run src/features/weather/weather.actions.test.ts`, 10/10).
> - **Echte Daten:** Ortssuche und Wetter liefen gegen das echte Open-Meteo (Frankfurt, Jakutsk, New York, Reykjavík, Kairo). Die Werte wurden mit einer direkten Open-Meteo-Abfrage verglichen.
> - **Testkonten:** Jede Lane hat höchstens ein Wegwerfkonto über die App angelegt und am Ende über „Konto löschen“ wieder entfernt. Ein zweites Konto für die Sicherheits-Lane lehnte die Registrierungsbremse von PROJ-1 ab (`zu_viele_registrierungen`).
> - **Datenbank-Nachweis:** Die Lanes hatten keinen Direktzugang, weil `.env.local` gesperrt ist und nicht gelesen wurde. Deshalb hat der Nutzer am 2026-12-21 (06:36 UTC) `node --env-file=.env.local scripts/qa-rls-home.mjs` gegen das Supabase-Cloud-Projekt ausgeführt. Ergebnis: **28 von 28 bestanden** (Screenshot der Ausgabe). Unten zitiert als „DB-Skript“.
> - **Nutzertests:** AC-8, EC-3, EC-11 und die Desktop-Darstellung von AC-6 hat der Nutzer am 2026-12-21 im Browser geprüft. Dafür war Open-Meteo über die `hosts`-Datei gesperrt.
> - **Neuer QA-Unit-Test:** `src/features/weather/components/home-location-section.test.tsx` (10 Tests) wurde **nach** dem Suite-Lauf geschrieben und ist deshalb nicht im Log. Er wurde einzeln ausgeführt: 10/10 grün. Rotprobe: Alle Erwartungen der Datei wurden in einem Durchgang gebrochen (Meldungstexte, Toast-Texte, Abbrechen-Verhalten, Fehlerzweig), jeder Test schlug fehl, danach wiederhergestellt und erneut grün.
> - **Prüf-Definitionen:** Kein Test wurde übersprungen oder abgeschwächt. `.skip`, `.only` und `.todo` kommen in den neuen Testdateien nicht vor.

## Akzeptanzkriterien

### Wohnort in den Einstellungen

#### AC-1: Abschnitt „Wohnort“ über „Konto“
- [x] Ohne Wohnort enthält das HTML von `/einstellungen` die Karte „Wohnort“ vor „Konto“ mit dem Feld „Ort suchen“ und „Suchen“; mit Wohnort den Ortsnamen mit „Ändern“ und „Entfernen“ (Abnahme-Lane, `curl` mit Sitzung). Code: `src/app/(app)/einstellungen/page.tsx`, `home-location-section.tsx`.
- [x] Komponententest: Anzeige- und Suchmodus (`home-location-section.test.tsx`).

#### AC-2: Ortssuche mit bis zu 5 Treffern
- [x] Server: `ortSuchen("Frankfurt")` liefert 5 Treffer mit Name, Region und Land auf Deutsch, darunter „Frankfurt am Main, Hessen, Deutschland“ und „Frankfurt (Oder), Brandenburg, Deutschland“ (Abnahme-Lane). Die Trefferzahl begrenzen `MAX_HITS=5` (`weather.integration.ts`) und `weather.integration.test.ts`.
- [x] Komponente: Die Trefferliste „Gefundene Orte“ wird nach dem Absenden angezeigt (`home-location-section.test.tsx`).
- [!] Absenden per Eingabetaste im echten Browser: NICHT GEPRÜFT (kein Browser). Das Formular ist ein `<form>` mit `handleSubmit`, die Eingabetaste löst also das Absenden aus (`home-location-section.tsx:105`).
- Siehe BUG-1 (Low): Zwei Treffer können gleich aussehen.

#### AC-3: Treffer wählen speichert den Wohnort
- [x] `wohnortSpeichern` mit einem Treffer liefert `ok`. Danach zeigt `/einstellungen` den Ort mit „Ändern“/„Entfernen“, und `/` zeigt das Wetter dieses Orts (Abnahme-Lane).
- [x] Toast „Wohnort gespeichert“ (`home-location-section.test.tsx`).

#### AC-4: Ändern und Abbrechen
- [x] Ein neuer Treffer ersetzt den Wohnort (Abnahme-Lane, Laufzeit, zurückgelesen aus `/einstellungen`).
- [x] „Ändern“ zeigt das Suchfeld mit „Abbrechen“, und „Abbrechen“ stellt die Anzeige ohne Speicheraufruf wieder her (`home-location-section.test.tsx`).

#### AC-5: Entfernen ohne Nachfrage
- [x] `wohnortEntfernen` liefert `ok`. Danach zeigt `/einstellungen` das Suchfeld und `/` die Karte „Wohnort festlegen“ (Abnahme-Lane).
- [x] Toast „Wohnort entfernt“, keine Nachfrage (`home-location-section.test.tsx`).

### Wetterkarte auf dem Dashboard

#### AC-6: Wetterkarte mit frischen Werten
- [x] Frankfurt: 5°, „Nebel“, H/T-Werte, „Regen 88 %“, „Stand HH:MM“. Die Werte stimmen mit einer direkten Open-Meteo-Abfrage überein (Abnahme-Lane). Gerundet wird in `formatTemperatur` (`weather.rules.ts`, getestet in `weather.rules.test.ts`).
- [x] Optische Darstellung auf dem Desktop, vom Nutzer per Screenshot am 2026-12-21: große Temperatur, Symbol mit „Bedeckt“, „H: · T:“, „Regen 5 %“, „Stand“ oben rechts, Farbverlauf. Mobile Breiten und andere Browser: NICHT GEPRÜFT.

#### AC-7: Ohne Wohnort die Karte „Wohnort festlegen“
- [x] Das HTML von `/` enthält „Leg deinen Wohnort fest, um das Wetter zu sehen.“ und den Link „Wohnort festlegen“ auf `/einstellungen`, aber keinen Wetterhinweis (Abnahme-Lane). Code: `weather-card.tsx`.

#### AC-8: Open-Meteo langsam oder ausgefallen
- [x] Streaming: Gewohnheiten und Wetter kommen getrennt an (Gewohnheits-Chunk nach 145 ms, Wetter nach 227 ms, Abnahme-Lane). Gewohnheiten warten also nicht auf das Wetter.
- [x] Frist im Code: `dashboardWetterLaden` bricht nach `DEADLINE_MS=5000` ab und liefert `nicht_verfuegbar`, ohne Fehler zu werfen (`weather.data.ts`). Belegt mit Fake-Timern in `weather.data.test.ts`. Die Box „Wetter gerade nicht verfügbar“ mit „Erneut versuchen“ steht in `weather-card.tsx`, ohne Wetterdaten gibt es keinen Hinweis (`hinweisTextFuer` → `null`).
- [x] **Blockierter Dienst, vom Nutzer geprüft am 2026-12-21 (Windows, Browser, localhost:3000):** `api.open-meteo.com` war per `hosts`-Datei auf `0.0.0.0` und `::` gesperrt, Wohnort „Bezirk Hamburg-Mitte, Freie und Hansestadt Hamburg, Deutschland“. Nach dem Neuladen erschien „Wetter gerade nicht verfügbar“ mit „Erneut versuchen“ **sofort**, also unter 5 s. Die Gewohnheiten waren da und ließen sich abhaken. An der offenen Outdoor-Gewohnheit „test“ stand kein Wetterhinweis (Screenshots des Nutzers).
- [!] **Verzögerter Dienst, der gar nicht antwortet (die 5-s-Frist greift):** zur Laufzeit NICHT GEPRÜFT. Die Sperre weist die Verbindung sofort ab, eine hängende Verbindung erzeugt sie nicht. Belegt nur über `weather.data.test.ts` (Fake-Timer, Abbruch nach 5000 ms).

### Wetterhinweis an Outdoor-Gewohnheiten

#### AC-9: Regenhinweis
- [x] New York (Regencode bzw. ≥ 50 %): Der Text „Heute ist Regen angesagt – plane ein Zeitfenster oder eine Alternative.“ steht an der offenen Outdoor-Gewohnheit (Abnahme-Lane, HTML von `/`). Die Regeln in `hinweisArt` sind in `weather.rules.test.ts` getestet, inklusive Schwelle 49/50.

#### AC-10: Frosthinweis und kombinierter Text
- [x] Jakutsk: Frosthinweis „Heute wird es frostig – zieh dich warm an.“. Reykjavík: kombinierter Text. Kairo: kein Hinweis (Abnahme-Lane).
- [x] Grenze ≤ 0,0 °C ungerundet (`weather.rules.test.ts`).

#### AC-11: Hinweis verschwindet beim Abhaken
- [x] Server: Nach dem Abhaken der Outdoor-Gewohnheit enthält das HTML keinen Hinweis mehr. Nach dem Zurücknehmen ist er wieder da (Abnahme-Lane mit Jakutsk). Gewohnheiten ohne „Draußen“ bekommen keinen Hinweis.
- [x] Komponente: `habit-row.tsx` zeigt `OutdoorNotice` nur bei `isOutdoor && !done`. Getestet in `habit-list.test.tsx`, Block „HabitList weather attach points (PROJ-2)“.
- [!] Verschwinden ohne Neuladen im echten Browser: NICHT GEPRÜFT (kein Browser). Der Zustand `done` ist optimistisch und clientseitig, die Komponente reagiert also darauf.

### Datenschutz und Zugriff

#### AC-12: Datenminimierung, kein Browserkontakt zu Open-Meteo
- [x] `open-meteo` kommt in 48 Client-Chunks und im HTML von `/` und `/einstellungen` 0-mal vor. Server-Funktionen tauchen in den Client-Chunks nicht auf. `server-only` steht in `weather.integration.ts:1` und `weather.data.ts:1` (Abnahme- und Sicherheits-Lane).
- [x] Abfrage mit `credentials: 'omit'`, `cache: 'no-store'`, nur `Accept`-Header (`weather.integration.ts:43-48`). Die genaue Parameterliste ohne Nutzer-ID und E-Mail belegt `weather.integration.test.ts:40,112-117`.
- [x] Gespeichert werden nur `home_label`, `home_latitude` und `home_longitude` (Migration `20261222000001`, Zeilen 19-22). Nach einer Suche enthält der zurückgelesene Wohnort keinen Suchbegriff.
- [!] Netzwerk-Tab im Browser: NICHT GEPRÜFT (kein Browser). Ersatzweise belegt über Bundle-Grep und `server-only`.

#### AC-13: Kein Zugriff auf fremde Wohnorte
- [x] Über die App: Keine Action nimmt eine Nutzer-ID an, sie kommt aus der Sitzung (`weather.actions.ts:27`). Geschrieben wird mit `.eq('id', userId)` (`weather.data.ts:37`). Eingeschleuste Felder `id`, `user_id` und `created_at` verwirft Zod. Gespeichert wird nur in der eigenen Zeile (Sicherheits-Lane, attack4.mjs).
- [x] Anonym: Alle drei Actions leiten ohne Sitzung per 307 nach `/anmelden` um. Über öffentliche Seiten gepostet liefern sie `200 {}` ohne Daten und ohne Änderung (Sicherheits-Lane, attack1/attack2.mjs).
- [x] RLS in der Migration: `profiles` hat RLS (`20261220000001_profiles.sql:13`), SELECT und UPDATE nur für den Besitzer (Zeilen 17-26), keine Regel für insert, delete oder anon. Die neuen Spalten fallen darunter, eine neue Regel gibt es nicht.
- [x] **Direkt über die Supabase-Schnittstelle (DB-Skript, 28/28):**
  - Mit As Sitzung: Bs Wohnort lesen, nach Bs Ortsnamen suchen, ihn setzen, ändern, entfernen, alle fremden Profile ändern und Bs Profil löschen ergab jeweils 0 Zeilen, und Bs Wohnort blieb unverändert. Ein Profil mit `id = B` anzulegen und die eigene `id` auf B zu ändern wurde abgelehnt.
  - Anonym: Lesen ergab keine Daten, Setzen und Entfernen 0 Zeilen, Anlegen wurde abgelehnt.
  - Konto löschen entfernt das Profil samt Wohnort, und Bs Wohnort bleibt unberührt.
- Siehe BUG-3 (Low): Lesen filtert nicht zusätzlich nach der Nutzer-ID.

#### AC-14: Datenschutzseite
- [x] `curl /datenschutz` enthält: „Deinen Wohnort als Ort mit Koordinaten der Ortsmitte – freiwillig“, „Das Wetter und die Ortssuche kommen von Open-Meteo.“, „die Koordinaten deines Wohnorts – nicht deine E-Mail-Adresse und keine Kennung von dir“ und „jederzeit unter Einstellungen → Wohnort wieder entfernen“ (Abnahme- und Sicherheits-Lane).

## Grenzfälle

#### EC-1: Keine Treffer
- [x] `ortSuchen("Xyzabc")` liefert `keine_treffer`, und die Meldung „Kein Ort gefunden. Prüfe die Schreibweise.“ steht in `WEATHER_MESSAGES`. Der Wohnort bleibt unverändert (Abnahme-Lane, Laufzeit). Komponente: `home-location-section.test.tsx`.

#### EC-2: Suchbegriff zu kurz oder zu lang
- [x] Serverseitig: 1 Zeichen und nur Leerzeichen ergeben „Bitte gib mindestens 2 Zeichen ein“, 101 Zeichen „Höchstens 100 Zeichen“, 100 Zeichen mit Rand-Leerzeichen werden angenommen (Sicherheits-Lane, INJ-2). Schema: `weather.schema.ts:8-12`, getestet in `weather.schema.test.ts`.
- [x] Clientseitig: Die Feldmeldung erscheint, und `ortSuchen` wird nicht aufgerufen (`home-location-section.test.tsx`).

#### EC-3: Ortssuche nicht erreichbar oder zu langsam
- [x] Timeout von 5 s mit Abbruch und Fehlerfälle ergeben `dienst_nicht_erreichbar` (`weather.integration.ts`, `TIMEOUT_MS=5000`; `weather.integration.test.ts`). Die Meldung „Ortssuche gerade nicht verfügbar, bitte erneut versuchen.“ wird angezeigt (`home-location-section.test.tsx`).
- [x] Echter Ausfall, vom Nutzer geprüft am 2026-12-21: Mit `geocoding-api.open-meteo.com` in der `hosts`-Datei gesperrt zeigte die Suche nach „Frankfurt“ „Ortssuche gerade nicht verfügbar, bitte erneut versuchen.“, und der Abschnitt blieb im Suchmodus (Screenshot des Nutzers).

#### EC-4: Speichern oder Entfernen schlägt fehl
- [x] Manipulierte Werte werden mit `ungueltige_eingabe` und der Meldung „Konnte nicht gespeichert werden, bitte erneut versuchen.“ abgelehnt, und der Stand bleibt unverändert (Sicherheits-Lane, INJ-3). 0 betroffene Zeilen oder ein Datenbankfehler ergeben `dienst_nicht_erreichbar` (`weather.data.test.ts`). Die Komponente zeigt die Meldung und behält den Stand (`home-location-section.test.tsx`).

#### EC-5: Doppelklick bzw. zwei Tabs
- [x] Garantie im Code: Alle drei Felder werden in **einer** Update-Anweisung geschrieben (`weather.data.ts:37`). Die Prüfregel `profiles_home_all_or_nothing` steht in der Migration (`20261222000001_profiles_home_location.sql:24-28`).
- [x] Laufzeit: Zwei parallele Speicheraufrufe (Jakutsk/Kairo per `Promise.all`) hinterlassen einen vollständigen, zusammengehörigen Ort (Abnahme-Lane).
- [x] Die Cloud-Datenbank lehnt selbst ab (DB-Skript): nur Name, fehlender Breiten- oder Längengrad, fehlender Name, Breitengrad 91 und −90,0001, Längengrad 181, leerer Name, Name mit Rand-Leerzeichen, 201 Zeichen und bei leerem Wohnort nur einen Breitengrad. Jeder Fall ergab 23514, nichts wurde geändert. Grenzwerte (200 Zeichen, −90, 180) werden angenommen. 8 gleichzeitige Speicherungen verschiedener Orte hinterließen einen vollständigen, zusammengehörigen Ort.

#### EC-6: Niederschlagsarten zählen als Regen
- [x] Alle WMO-Codes für Niesel, Regen, Schauer, Gewitter, Schnee, Schneeregen und gefrierenden Regen gelten als Niederschlag, Bewölkt, Nebel und Sonne nicht (`weather.rules.test.ts`, Tabelle über alle Codes).

#### EC-7: Andere Zeitzone
- [x] New York: „Stand 16:30“ in Ortszeit, Tageswerte für den Ortstag (Abnahme-Lane). Die Abfrage nutzt `timezone=auto` (`weather.integration.test.ts`).

#### EC-8: Fehlende Tageswerte
- [x] Fehlende Werte erscheinen als „–“, und der Hinweis wird nur aus vorhandenen Werten bestimmt. Fehlen die aktuellen Werte ganz, ist das Ergebnis `nicht_verfuegbar` (`weather.rules.test.ts`, `weather.schema.test.ts` mit `.catch(null)`).

#### EC-9: „Draußen“ ändern
- [x] Abnahme-Lane: Nach dem Setzen bzw. Entfernen von „Draußen“ zeigt bzw. verliert die Gewohnheit den Hinweis im HTML. Der Hinweis hängt an `habit.isOutdoor` in `habit-row.tsx`, die Liste aktualisiert sich nach dem Speichern (PROJ-3).
- [!] Ohne Neuladen im echten Browser: NICHT GEPRÜFT (kein Browser).

#### EC-10: Fehler in einer Karte lassen die andere unberührt
- [x] Code: Auch im Fehlerzweig der Gewohnheiten rendert `src/app/(app)/page.tsx` die Wetterkarte. Das Wetter-Promise wird nie abgelehnt (`weather.data.ts`). Getestet in `habit-list.test.tsx` (Wetter-Slot).
- [!] Echter Ausfall der Gewohnheiten zur Laufzeit: NICHT GEPRÜFT (Supabase lässt sich von hier nicht gezielt abschalten).

#### EC-11: „Erneut versuchen“
- [x] Code: `weather-retry-button.tsx` ruft `router.refresh()` in einer Transition auf. Die Seite holt die Server-Komponenten neu, ohne ganz neu zu laden. Erneut gilt die Frist von 5 s.
- [x] Vom Nutzer geprüft am 2026-12-21 (Browser): Erst zeigte das Dashboard bei gesperrtem Dienst die Box „Wetter gerade nicht verfügbar“. Dann wurde die Sperre in der `hosts`-Datei entfernt und „Erneut versuchen“ geklickt, ohne die Seite neu zu laden. Danach erschien die Wetterkarte „Bezirk Hamburg-Mitte, 5°, Bedeckt, H: 7° · T: 5°, Regen 5 %, Stand 07:30“. Weder Regen noch Frost war angesagt, also stand an „test“ kein Hinweis (Screenshot des Nutzers).

## Sicherheitsprüfung

- [x] **Authentifizierung (SEC-03):** Ohne Sitzung leiten `/`, `/einstellungen` und alle drei Actions per 307 nach `/anmelden` um. Mit gefälschtem Token kommt `/anmelden?grund=abgelaufen` (attack1.mjs, `src/proxy.ts:44-48`). Über öffentliche Seiten gepostet bekommt man nichts (`200 {}`, attack2.mjs), weil die Actions selbst prüfen (`weather.actions.ts:24-28`, getestet in `weather.actions.test.ts:52-68`).
- [x] **CSRF:** Ein fremder `Origin` (`https://evil.example`, `null`) wird mit `500 Invalid Server Actions request` abgelehnt (attack6.mjs).
- [x] **Autorisierung über die App (SEC-03):** Die Nutzer-ID kommt nur aus der Sitzung, eingeschleuste Felder werden verworfen (attack4.mjs).
- [x] **Autorisierung direkt über die Supabase-Schnittstelle (SEC-03):** Mit fremder Sitzung und anonym kommt man nicht an fremde Wohnorte und kann sie nicht ändern (DB-Skript, siehe AC-13).
- [x] **Eingabeprüfung (SEC-02):**
  - Parameter-Injektion in den Suchbegriff (`&count=50`, `#`, CRLF, Metadaten-URL, Pfad-Traversal) wird als Name kodiert. Hosts und Pfade sind Konstanten, also kein SSRF (attack3.mjs, `weather.integration.ts:14-15, 86-89, 115-120`).
  - Manipulierte Koordinaten und Namen (lat 91, NaN, Infinity, Strings, halbe Wohnorte, 201 Zeichen) werden mit `ungueltige_eingabe` abgelehnt, und der Stand bleibt unverändert (attack4.mjs, `weather.schema.ts:16-23`).
  - XSS im Ortsnamen wird im HTML, im Flight-Payload und im `aria-label` maskiert. `dangerouslySetInnerHTML` kommt in `src` 0-mal vor.
  - Siehe BUG-2 (Low): Jeder gültige Name wird angenommen, nicht nur echte Suchtreffer.
- [!] **Drosselung der Ortssuche:** NICHT GEPRÜFT, nicht implementiert (optional fürs MVP). 25 Suchen in 5,4 s ergaben 25-mal `ok`. Das ist eine bewusste Design-Entscheidung (design.md, „Keine eigene Bremse für die Ortssuche“). Bei einer Veröffentlichung neu bewerten.
- [!] **Brute Force / Konto-Enumeration:** entfällt. PROJ-2 prüft keine Zugangsdaten. Die Bremse von PROJ-1 griff nebenbei bei der zweiten Registrierung.
- [x] **Keine Zugangsdaten oder Ortsdaten in der URL (SEC-05):** Das Suchformular hat `method="post"` und wird über `handleSubmit` abgeschickt (`home-location-section.tsx:105`).
- [x] **Keine Geheimnisse im Client (SEC-01):** `service_role`, `sb_secret_`, JWTs und `postgres://` kommen in `.next/static` und `.next/dev/static` 0-mal vor. `git log -p --all` hat 0 Treffer für Schlüsselmuster. Es gibt keine neuen Umgebungsvariablen.
- [x] **Keine sensiblen Daten in Antworten:** Treffer enthalten nur Name, Zusatz, Label und Koordinaten. Das Dashboard-HTML enthält keine Nutzer-ID, keine E-Mail und keine Koordinaten (attack5.mjs).
- [x] **Logs:** Geloggt wird nur die Art des Fehlers (`weather.integration.ts:28`, `weather.data.ts:86`). `weather.integration.test.ts:102` stellt sicher, dass der Ortsname nicht im Log landet.
- [x] **Security-Header (SEC-06):** `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` und HSTS auf `/`, `/einstellungen` und `/datenschutz` (curl -I).

## Regression

- [x] **PROJ-1 Registrierung & Login:** AC-1, 6, 7, 11, 12, 14, 15, 18, 19, 20, Teile von AC-22 und EC-3 wurden zur Laufzeit bestanden (Regressions-Lane). Die Kontolöschung entfernt das Profil samt Wohnort.
- [x] **PROJ-3 Gewohnheiten:** AC-1 bis 4, AC-6 bis 8, EC-1, EC-3 und EC-5 wurden zur Laufzeit bestanden. Die Gewohnheitsliste rendert mit und ohne Wetter-Slot. Ein Dashboard-Aufruf mit Wetter dauerte 0,36 s.
- [x] **Testsuite:** 17 Dateien, 205 Tests, 0 fehlgeschlagen (`qa-proj2-suite.log`).
- [!] Visuelle Darstellung und Client-Interaktionen von PROJ-1 und PROJ-3: NICHT GEPRÜFT (kein Browser).
- [x] Kontolöschung entfernt das Profil samt Wohnort (DB-Skript `account_delete_cascade`, 0 Zeilen übrig).
- [!] Erneute Registrierung mit derselben Adresse: NICHT GEPRÜFT (Registrierungsbremse).
- Hinweis außerhalb des Umfangs: Die Platzhalterzeile unter „Deployments“ in `features/INDEX.md` (`v1.0.0 · 2026-01-31 · https://app.example.com`) widerspricht dem PRD („kein Deployment“). Das ist schon aus PROJ-1 bekannt und kein PROJ-2-Fehler.

## E2E-Tests
- Status: **nicht ausgeführt** (für kritische Abläufe `/e2e-tests` ausführen)

## Nicht geprüft in diesem Lauf

- [!] **AC-8 – Dienst, der gar nicht antwortet:** Die Sperre über die `hosts`-Datei weist sofort ab. Die 5-s-Frist bei einer hängenden Verbindung ist nur über den Unit-Test belegt.
- [!] Darstellung in Chrome, Firefox und Safari sowie bei 375 px, 768 px und 1440 px: kein Browser in `/qa`. Das deckt nur `/e2e-tests` oder ein Mensch ab.
- [!] Netzwerk-Tab und Browserkonsole (AC-12): braucht DevTools. Ersatzweise über Bundle-Grep belegt.
- [!] Eingabetaste und Verschwinden des Hinweises ohne Neuladen im echten Browser (AC-2, AC-11, EC-9): Clientinteraktionen, nur über Komponententests belegt. „Erneut versuchen“ (EC-11) hat der Nutzer geprüft.
- [!] Echter Ausfall der Gewohnheiten bei laufendem Wetter (EC-10): lässt sich von hier nicht gezielt auslösen.
- [!] Server-Log des laufenden Dev-Servers auf Ortsdaten: nicht eingesehen, nur über Code und Unit-Test belegt.
- [!] Drosselung der Ortssuche: nicht implementiert (bewusste Design-Entscheidung, optional fürs MVP).
- [!] PRD-Ziel „Registrierung bis erste abgehakte Gewohnheit unter 2 Minuten“: nicht gemessen. PROJ-2 fügt diesem Weg keinen Pflichtschritt hinzu (AC-7).

## Gefundene Fehler

#### BUG-1: Gleichnamige Treffer sind nicht zu unterscheiden
- **Schwere:** Low
- **Status:** Deferred
- **Klasse:** Die Ergebnisanzeige stützt sich auf Merkmale, die nicht eindeutig sind (Name, Region, Land).
- **Control / AC:** AC-2
- **Sweep:** none. Eine Suche kann nicht ausdrücken, welche Merkmale im Einzelfall reichen.
- **Schritte zum Nachstellen:**
  1. In den Einstellungen nach „Āb“ suchen.
  2. Erwartet: Jeder Treffer ist von den anderen zu unterscheiden.
  3. Tatsächlich: „Āb, Isfahan, Iran“ erscheint zweimal, die beiden Orte haben verschiedene Koordinaten.

#### BUG-2: Der Server nimmt jeden gültigen Ort an, nicht nur echte Suchtreffer
- **Schwere:** Low
- **Status:** Deferred
- **Klasse:** Vom Client gelieferte Werte werden übernommen, obwohl sie fachlich aus der Ortssuche stammen sollen.
- **Control / AC:** SEC-02 · AC-12 („Gespeichert wird nur der gewählte Ort … aus der Ortssuche“)
- **Sweep:** `grep -rn "homeLocationSchema.safeParse" src/features --include=*.ts | grep -v test` — 1 Treffer (`weather.actions.ts:53`)
- **Schritte zum Nachstellen:**
  1. Die Action `wohnortSpeichern` direkt mit `{label: "Irgendwo", latitude: 10, longitude: 20}` aufrufen.
  2. Erwartet laut Spec: Nur ein Ort aus der Ortssuche wird gespeichert.
  3. Tatsächlich: Der frei erfundene Ort wird gespeichert. Das Schema prüft Länge und Wertebereich, aber nicht die Herkunft. Betroffen ist nur der eigene Wohnort, und es entsteht kein Leck. design.md hat das bewusst so entschieden.

#### BUG-3: Der Lesezugriff auf den Wohnort filtert nicht zusätzlich nach der Nutzer-ID
- **Schwere:** Low
- **Status:** Deferred
- **Klasse:** Leseabfragen, die sich allein auf RLS verlassen, obwohl das Design einen Besitzerfilter verspricht.
- **Control / AC:** SEC-03 · AC-13
- **Sweep:** `grep -rn "\.from('" src --include=*.ts | grep -v test | grep "select(" | grep -vc "\.eq("` — 1 Treffer (`weather.data.ts:21`)
- **Schritte zum Nachstellen:**
  1. `src/features/weather/weather.data.ts:21` lesen.
  2. Erwartet laut design.md (Behaviors & Access): „die Abfrage filtert zusätzlich nach der Nutzer-ID“.
  3. Tatsächlich: `select(...).maybeSingle()` ohne `.eq('id', …)`. Die Abweichung steht in den Build-Notizen von design.md. Ausnutzbar ist sie nicht: RLS greift, und bei mehr als einer Zeile scheitert `maybeSingle` und liefert `dienst_nicht_erreichbar`. Es fehlt aber die zweite Verteidigungsschicht.

## Zusammenfassung
- **Akzeptanzkriterien:** 14 von 14 bestanden. AC-8 hat der Nutzer mit gesperrtem Dienst geprüft. Nur der Fall „hängende Verbindung“ ist allein per Unit-Test belegt. AC-13 ist über die App und direkt in der Datenbank belegt (DB-Skript 28/28).
- **Grenzfälle:** 11 von 11 ohne Fehler. EC-9 und EC-10 sind teilweise nur über Code und Tests belegt (kein Browser bzw. kein gezielter Ausfall der Gewohnheiten).
- **Gefundene Fehler:** 3 insgesamt (0 Critical, 0 High, 0 Medium, 3 Low). Offen: 0, Deferred: 3 (Vorschlag; der Nutzer hat nicht widersprochen).
- **Sicherheit:** 10 von 12 Prüfungen belegt, 2 NICHT GEPRÜFT: Drosselung der Ortssuche (nicht implementiert, bewusste Entscheidung) und Brute Force (entfällt, keine Zugangsdaten).
- **Produktionsreif:** JA
- **Empfehlung:** Freigeben. Die drei Low-Fehler später gesammelt mit `/build PROJ-2 deferred` beheben. Offen bleiben nur die Punkte unter „Nicht geprüft“, vor allem Mobilansicht und andere Browser (`/e2e-tests` oder ein Mensch).

> „Produktionsreif: JA“ bedeutet *keine Critical- oder High-Fehler*. Es bedeutet **nicht**, dass alles geprüft wurde. Alles unter „Nicht geprüft“ ist weiter offen.
