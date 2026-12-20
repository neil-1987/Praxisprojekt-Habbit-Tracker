# PROJ-2 Aufgaben

> Erzeugt von `/tasks` aus `spec.md` + `design.md`. Der geordnete, nachvollziehbare Bauplan: die Brücke zwischen Vertrag (WAS) und Bau (WIE).
> `[P]` = parallelisierbar: Die Dateien der Aufgabe überschneiden sich mit keiner anderen `[P]`-Aufgabe derselben Ebene, `/build` kann sie an einen eigenen Subagenten geben.
> Ebenen laufen **nacheinander** (jede ist eine Schranke). Aufgaben **innerhalb** einer Ebene laufen parallel, wo `[P]` steht. Jede Aufgabe nennt die AC-IDs aus `spec.md`, die sie erfüllt: die Kette AC → Aufgabe → Test.
> `[user]` = eine Einstellung oder Handlung, die nur der Nutzer machen kann: `where:` statt `files:`, nie `[P]`, wird vom Nutzer abgehakt. `/build` übergibt sie nur.
> Owner: `/tasks` legt diese Datei an, `/build` hakt ab, außer bei `[user]`-Aufgaben.
> Kein Statusfeld hier. Der Status steht nur in `features/INDEX.md`.

## Ebene 1 — Grundlagen

- [x] T1 [P]  Migration: Spalten `home_label`, `home_latitude`, `home_longitude` in `profiles` (alle optional), Prüfregeln „alle drei gesetzt oder alle drei leer“, Anzeigename getrimmt 1–200, Breite −90 bis 90, Länge −180 bis 180; keine neue Zugriffsregel (vorhandene RLS nur Besitzer)  · files: supabase/migrations/20261222000001_profiles_home_location.sql  · → AC-3, AC-5, AC-13, EC-5
- [x] T2 [P]  Prüfregeln (Zod): Suchbegriff getrimmt 2–100 mit deutschen Meldungen, Wohnort speichern (Anzeigename 1–200, Breite, Länge), Antworten von Open-Meteo (Ortssuche mit optionaler `results`-Liste, unpassende Einträge verworfen; Vorhersage `current` und `daily` mit Werten oder null), samt Tests  · files: src/features/weather/weather.schema.ts, src/features/weather/weather.schema.test.ts  · → AC-2, AC-12, EC-2, EC-8
- [x] T3 [P]  Reine Regeln mit eigenen Eingabetypen: Anzeigename aus Name/Region/Land (leere und doppelte Teile entfallen), Tabelle Wettercode → Zustand + Symbolschlüssel + Niederschlag, Hinweisart (`regen`, `frost`, `regen_und_frost`, keine) und wörtliche Hinweistexte, Rundung („−0“ → „0“), „–“ für fehlende Werte, „Stand HH:MM“ aus der Ortszeit, Ergebnis-Codes mit deutschen Meldungen, Typen `Treffer`, `Wohnort`, `WetterErgebnis`, samt Tests (49/50 %, 0,4/0,0/−0,4 °C, Schnee ohne Wahrscheinlichkeit, Nebel, Regen + Frost, fehlende Tageswerte, unbekannter Code)  · files: src/features/weather/weather.rules.ts, src/features/weather/weather.rules.test.ts  · → AC-2, AC-6, AC-9, AC-10, EC-6, EC-7, EC-8
- [x] T4 [P]  Datenschutzseite ergänzen: Wohnort freiwillig und jederzeit in den Einstellungen entfernbar; an Open-Meteo gehen nur Suchbegriff bzw. Ort, nicht die E-Mail-Adresse  · files: src/app/datenschutz/page.tsx  · → AC-14
- [ ] T5 [user]  Migration in die Supabase-Datenbank übertragen (erst nach T1, fragt nach dem Datenbank-Passwort)  · where: Terminal im Projektordner → `npx supabase db push --remote`  · → AC-3, AC-5, AC-13, EC-5

## Ebene 2 — Open-Meteo und Anschluss an die Gewohnheiten

- [x] T6 [P]  Integration (`server-only`): `orteSuchen` (nur `name`, `count=5`, `language=de`, `format=json`) und `wetterHolen` (nur `latitude`, `longitude`, `current=temperature_2m,weather_code`, `daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max`, `timezone=auto`, `forecast_days=1`), feste Adressen, `no-store`, Abbruch nach 5 s bzw. per Signal, Netzfehler/HTTP ≠ 200/kaputtes JSON/Schemafehler → `dienst_nicht_erreichbar`, Log ohne Ortsdaten, Übersetzung in die Typen aus `weather.rules.ts`, samt Tests mit nachgebildetem `fetch` (erlaubte Parameter, hängende Anfrage mit künstlicher Uhr, kaputtes JSON, leere Trefferliste)  · files: src/features/weather/weather.integration.ts, src/features/weather/weather.integration.test.ts  · → AC-2, AC-6, AC-8, AC-12, EC-1, EC-3, EC-8
- [x] T7 [P]  Anschlussstellen in PROJ-3: optionale Props `weather` (zwischen Seitenkopf und Gewohnheitskarte) und `outdoorNotice` (Versprechen auf Text oder null) in `HabitList`; `HabitRow` zeigt `OutdoorNotice` nur bei „Draußen“ und heute offen; `OutdoorNotice` liest mit `use()` in `Suspense` ohne Platzhalter, Box in Hinweisfarben mit Rolle „note“; ohne Props unverändert, samt Komponenten-Test (Hinweis bei offen, weg beim Abhaken, nie ohne „Draußen“, nichts bei null)  · files: src/features/habits/components/habit-list.tsx, src/features/habits/components/habit-row.tsx, src/features/habits/components/outdoor-notice.tsx, src/features/habits/components/habit-list.test.tsx  · → AC-9, AC-10, AC-11, EC-9

## Ebene 3 — Datenzugriff

- [x] T8  Datenzugriff (`server-only`): `wohnortLesen`, `wohnortSetzen` und `wohnortEntfernen` (alle drei Felder in einer Änderung der eigenen Profilzeile, 0 Zeilen/Fehler → `dienst_nicht_erreichbar`), `dashboardWetterLaden` (kein Wohnort → keine Anfrage; gemeinsame Frist 5 s ab Aufruf mit Abbruch; Ergebnis `kein_wohnort` / `nicht_verfuegbar` / `ok` mit Hinweisart; wird nie abgelehnt), samt Tests (eine Änderung mit allen Feldern, Frist mit künstlicher Uhr, unerwarteter Fehler → `nicht_verfuegbar`)  · files: src/features/weather/weather.data.ts, src/features/weather/weather.data.test.ts  · → AC-3, AC-5, AC-6, AC-7, AC-8, AC-13, EC-4, EC-5, EC-7

## Ebene 4 — Actions und Wetterkarte

- [x] T9 [P]  Server Actions `ortSuchen`, `wohnortSpeichern`, `wohnortEntfernen`: Schema erneut prüfen, Sitzung mit `getSessionState` (abgemeldet → Umleitung `/anmelden?grund=abgelaufen`, nicht erreichbar → `dienst_nicht_erreichbar`, in beiden Fällen keine Anfrage an Open-Meteo), nach Speichern/Entfernen `revalidatePath('/einstellungen')` und `revalidatePath('/')`, samt Tests  · files: src/features/weather/weather.actions.ts, src/features/weather/weather.actions.test.ts  · → AC-2, AC-3, AC-4, AC-5, AC-12, EC-1, EC-2, EC-3, EC-4, EC-5
- [x] T10 [P]  Wetterkarte (Server Component) mit den Zuständen Wetter (Ortsname, „Stand“, große Temperatur, Symbol + Zustand, „H: · T:“, „Regen x %“, „–“ bei fehlenden Werten, Verlauf laut Design-System), kein Wohnort (Satz + Link „Wohnort festlegen“) und nicht verfügbar (Alert + „Erneut versuchen“); Skeleton; Button „Erneut versuchen“ als Client mit `router.refresh()` im Übergang  · files: src/features/weather/components/weather-card.tsx, src/features/weather/components/weather-card-skeleton.tsx, src/features/weather/components/weather-retry-button.tsx  · → AC-6, AC-7, AC-8, EC-8, EC-11

## Ebene 5 — Seiten zusammensetzen

- [ ] T11 [P]  Abschnitt „Wohnort“ (Client): Suchformular mit react-hook-form + Schema, Trefferliste (bis 5, zweizeilig), „Kein Ort gefunden …“, Meldung bei nicht erreichbarer Ortssuche, gespeicherter Ort mit „Ändern“ / „Entfernen“, „Abbrechen“ im Ändern-Modus, Toasts, Fehler beim Aufruf abgefangen (`unstable_rethrow` zuerst); Einbindung über „Konto“ in den Einstellungen inkl. Alert, wenn der Wohnort nicht geladen werden kann  · files: src/features/weather/components/home-location-section.tsx, src/app/(app)/einstellungen/page.tsx  · → AC-1, AC-2, AC-3, AC-4, AC-5, EC-1, EC-2, EC-3, EC-4
- [ ] T12 [P]  Dashboard: `dashboardWetterLaden()` zuerst ohne `await` starten, Hinweistext-Versprechen ableiten, Gewohnheiten wie bisher laden, `WeatherCard` in `Suspense` mit Skeleton als `weather` und das Versprechen als `outdoorNotice` an `HabitList`; im Fehlerzweig der Gewohnheiten dieselbe Wetterkarte zwischen Seitenkopf und `HabitsError`  · files: src/app/(app)/page.tsx  · → AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, EC-9, EC-10

## Parallelisierung

- **Ebenen sind Schranken.** Eine Ebene startet erst, wenn die vorige vollständig integriert und gegen ihre AC-IDs geprüft ist: Grundlagen (E1) → Open-Meteo und Anschluss (E2) → Datenzugriff (E3) → Actions und Karte (E4) → Seiten (E5).
- **`[P]` verlangt getrennte Dateien.** Keine zwei `[P]`-Aufgaben einer Ebene nennen denselben Pfad.
- **T2 und T3 parallel:** Die Regeln haben eigene Eingabetypen und importieren das Schema nicht. Die Integration (T6) übersetzt die geprüfte Antwort in diese Typen.
- **`[user]`-Aufgaben werden nie gebaut.** T5 kommt, sobald T1 geschrieben ist. Das Kästchen bleibt offen, bis der Nutzer es abhakt.
- **Abdeckung:** AC-1 bis AC-14 und EC-1 bis EC-11 hängen jeweils an mindestens einer Aufgabe. AC-13 (fremde Zugriffe) und AC-8 (gesperrter Wetterdienst, Zeit bis zur Hinweisbox) weist `/qa` zusätzlich direkt nach. Das PRD-Ziel „unter zwei Minuten“ misst `/qa` einmal von Hand.
