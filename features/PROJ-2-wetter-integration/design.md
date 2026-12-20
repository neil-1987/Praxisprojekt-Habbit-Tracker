# PROJ-2 — Technisches Design: Wetter-Integration

> Das technische Design (das WIE) für PROJ-2. Zwei Leser: der PM (gibt frei) und `/build` (baut danach). Kein Code, aber so genau, dass nichts geraten werden muss.
> Owner: `/architecture`. Der Vertrag (das WAS) steht in `spec.md`, die Aufgaben in `tasks.md`.
> Kein Status- oder Datumsfeld hier, der Status steht nur in `features/INDEX.md`.

## Überblick in einem Absatz

Der Wohnort kommt als **drei neue, freiwillige Felder ins vorhandene Profil** (`profiles`): Anzeigename, Breite und Länge. Er wird entweder ganz oder gar nicht gespeichert, nie halb. **Alle Anfragen an Open-Meteo stellt der App-Server**, nie der Browser. So erfährt Open-Meteo weder die IP-Adresse noch die Identität des Nutzers (AC-12). Die Ortssuche, das Speichern und das Entfernen laufen als **Server Actions** wie in PROJ-1 und PROJ-3. Auf dem Dashboard startet die Seite das Laden des Wetters, **wartet aber nicht darauf**: Die Gewohnheiten erscheinen sofort. Die Wetterkarte und die Hinweise an den Gewohnheiten werden nachgeliefert (Streaming mit `Suspense`), sobald das Wetter da ist, spätestens aber nach 5 Sekunden als „nicht verfügbar“. Ob es einen Regen- oder Frosthinweis gibt, entscheidet eine **reine Rechenregel** aus den Wetterwerten. Sie ist mit festen Werten testbar. Wetterdaten werden **nirgends gespeichert**.

## Component Structure

```
/einstellungen – Einstellungen                              src/app/(app)/einstellungen/page.tsx
+-- Seitenkopf „Einstellungen“ (wie bisher)
+-- Karte „Wohnort“ (neu, über „Konto“)                      Feature-Komponente home-location-section
|   +-- [Fehler beim Laden] Alert „Dein Wohnort konnte nicht geladen werden.“ + „Erneut versuchen“
|   +-- [Kein Wohnort / „Ändern“ geklickt] Suchformular
|   |   +-- Feld „Ort suchen“ (Input, Meldung darunter) + Button „Suchen“ (sekundär; Eingabetaste löst ihn aus)
|   |   +-- „Abbrechen“ (ghost) – nur im Ändern-Modus (AC-4)
|   |   +-- [Suche läuft] Button deaktiviert mit Ladesymbol
|   |   +-- [Treffer] Liste mit bis zu 5 Einträgen, jeder ein Button in voller Breite:
|   |   |     „Frankfurt am Main“ (500) · darunter gedämpft „Hessen, Deutschland“ (AC-2)
|   |   +-- [Keine Treffer] Text „Kein Ort gefunden. Prüfe die Schreibweise.“ (EC-1)
|   |   +-- [Fehler] Text in Fehlerfarbe „Ortssuche gerade nicht verfügbar, bitte erneut versuchen.“ (EC-3)
|   +-- [Wohnort gespeichert] Zeile: Symbol MapPin · „Frankfurt am Main, Hessen, Deutschland“
|       +-- „Ändern“ (sekundär) · „Entfernen“ (ghost) (AC-1, AC-4, AC-5)
+-- Karte „Konto“ (wie bisher, PROJ-1)
+-- Link „Datenschutz“ (wie bisher)

Rückmeldungen (sonner Toast): „Wohnort gespeichert“ (AC-3), „Wohnort entfernt“ (AC-5),
„Konnte nicht gespeichert werden, bitte erneut versuchen.“ (EC-4)

/  – Dashboard                                               src/app/(app)/page.tsx
+-- Seitenkopf „Heute“ (wie bisher, PROJ-3)
+-- Wetter-Bereich (neu, über der Gewohnheitskarte)          Platz „weather“ in HabitList
|   +-- [Laden]       Karte mit Skeleton (Temperaturblock + zwei Zeilen) (AC-8)
|   +-- [Kein Wohnort] schlichte Karte: Symbol MapPin · „Leg deinen Wohnort fest, um das Wetter zu sehen.“
|   |                 · Link „Wohnort festlegen“ (Button-Stil sekundär) → /einstellungen (AC-7)
|   +-- [Nicht verfügbar] Karte mit Alert „Wetter gerade nicht verfügbar“ + Button „Erneut versuchen“
|   |                 (beim Klick deaktiviert mit Ladesymbol, bis die neue Antwort da ist) (AC-8, EC-11)
|   +-- [Wetter]      Wetterkarte (Verlauf Akzent → Kartenfarbe laut docs/design-system.md) (AC-6)
|       +-- oben: Ortsname (nur der Name, z. B. „Frankfurt am Main“) · rechts klein „Stand 14:15“
|       +-- Temperatur groß „7°“ (≈ 44 px, 600, gleich breite Ziffern) · Wettersymbol · Zustand „Leichter Regen“
|       +-- Zeile: „H: 9° · T: 2°“ · Regenschirm-Symbol „Regen 70 %“; fehlende Werte als „–“ (EC-8)
+-- Karte „Gewohnheiten“ (wie bisher, PROJ-3)
    +-- Gewohnheitszeile
        +-- … wie bisher …
        +-- Wetterhinweis (neu) – nur wenn „Draußen“ UND heute offen UND ein Hinweis vorliegt (AC-9–AC-11)
              kleine Box in Hinweisfarben unter dem Namen, Symbol CloudRain bzw. Snowflake, ein Satz,
              Rolle „note“ (kein Alarm für Screenreader)
```

Benutzt werden nur vorhandene shadcn-Bausteine: `card`, `button`, `input`, `field`, `label`, `alert`, `skeleton`, `sonner`. Die Symbole kommen aus `lucide-react`. Die Trefferliste ist eine einfache Liste aus `button` (ghost, volle Breite), kein `command`/`popover`. Gesucht wird erst auf Knopfdruck, nicht schon beim Tippen.

## Code Structure

Neues Feature-Verzeichnis `src/features/weather/`. Es importiert nichts aus `src/features/habits/`, und `habits` importiert nichts aus `weather`. Zusammengesetzt wird beides in der Routing-Datei des Dashboards. PROJ-3 bekommt dafür nur zwei optionale Anschlussstellen (siehe unten).

| Modul / Pfad | Aufgabe und Schnittstelle | Erlaubte Abhängigkeiten |
| --- | --- | --- |
| `src/features/weather/weather.schema.ts` | Reine Prüfregeln (Zod). **Suchbegriff:** Leerzeichen am Rand entfernen, danach 2–100 Zeichen; Meldungen „Bitte gib mindestens 2 Zeichen ein“, „Höchstens 100 Zeichen“ (EC-2). **Wohnort speichern:** Anzeigename (Text, getrimmt, 1–200 Zeichen), Breite (Zahl −90 bis 90), Länge (Zahl −180 bis 180). **Antworten von Open-Meteo** (SEC-02, unvertrauenswürdig): Ortssuche = Objekt mit optionaler Liste `results`, je Eintrag `name` (Text, Pflicht), `latitude`/`longitude` (Zahlen im gültigen Bereich, Pflicht), `admin1`/`country` (Text, optional). Einträge, die nicht passen, werden verworfen. Wetter = `current` mit `time` (Text), `temperature_2m` (Zahl oder fehlt), `weather_code` (ganze Zahl oder fehlt); `daily` mit Listen `temperature_2m_max`, `temperature_2m_min`, `precipitation_probability_max` (je Zahl oder null). | Zod |
| `src/features/weather/weather.rules.ts` | Reine Regeln: **Anzeigename** eines Treffers aus Name, Region (admin1) und Land. Leere oder doppelte Teile entfallen („Berlin, Berlin, Deutschland“ wird zu „Berlin, Deutschland“). **Wettercode → deutscher Zustand + Symbolschlüssel** (Tabelle unten). **Niederschlag jetzt** (EC-6). **Hinweisart** aus den Werten: `regen`, `frost`, `regen_und_frost` oder keine (Regeln unten). **Hinweistext** je Art (wörtlich aus AC-9/AC-10). **Anzeigewerte:** Temperaturen auf ganze Grad runden, „−0“ wird „0“, fehlende Werte werden „–“. „Stand“ als „HH:MM“ aus der Ortszeit der Antwort. **Ergebnis-Codes und Meldungen:** `ok`, `ungueltige_eingabe`, `keine_treffer`, `dienst_nicht_erreichbar`. Typen `Treffer`, `Wohnort`, `WetterErgebnis` (siehe Data Model). | nur Typen und `weather.schema.ts` |
| `src/features/weather/weather.integration.ts` | Nur Server (`server-only`). **`orteSuchen(suchbegriff)`** fragt die Open-Meteo-Ortssuche ab (Parameter nur `name`, `count=5`, `language=de`, `format=json`). Ergebnis: bis zu 5 geprüfte Treffer, `keine_treffer` oder `dienst_nicht_erreichbar`. **`wetterHolen(breite, laenge, signal)`** fragt die Open-Meteo-Vorhersage ab (Parameter nur `latitude`, `longitude`, `current=temperature_2m,weather_code`, `daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max`, `timezone=auto`, `forecast_days=1`). Ergebnis: geprüfte Werte oder `dienst_nicht_erreichbar`. Für beide gilt: feste Adressen (`geocoding-api.open-meteo.com`, `api.open-meteo.com`), Parameter URL-kodiert, kein Cache (`no-store`), keine Cookies, keine Kennung des Nutzers, Abbruch nach 5 Sekunden. Netzfehler, Abbruch, HTTP ≠ 200, kaputtes JSON und Schemafehler werden zu `dienst_nicht_erreichbar`. Nie wird eine Exception nach außen gereicht. | `weather.schema.ts`, `weather.rules.ts`, `server-only` |
| `src/features/weather/weather.data.ts` | Nur Server (`server-only`). **`wohnortLesen()`** gibt den eigenen Wohnort oder „keiner“ zurück, bei Fehlern `dienst_nicht_erreichbar`. **`wohnortSetzen(wohnort)`** und **`wohnortEntfernen()`** setzen bzw. leeren alle drei Felder in **einer** Änderung der eigenen Profilzeile. 0 betroffene Zeilen und Datenbankfehler werden zu `dienst_nicht_erreichbar`. **`dashboardWetterLaden()`** liefert ein `WetterErgebnis`: Es liest den Wohnort, ruft `wetterHolen` auf und wendet die Regeln an. Für alles zusammen gilt **eine Frist von 5 Sekunden ab Aufruf**. Wird sie überschritten, wird die Anfrage abgebrochen. Das Ergebnis ist dann `nicht_verfuegbar`. Das Versprechen wird **immer erfüllt und nie abgelehnt**, damit kein Fehler bis zur Fehlerseite durchfällt. Alles läuft über den Server-Client aus `src/lib/supabase/server.ts` mit der Sitzung des Nutzers, also gilt RLS. | `src/lib/supabase/server.ts`, `weather.integration.ts`, `weather.rules.ts` |
| `src/features/weather/weather.actions.ts` | Server Actions (`'use server'`): **`ortSuchen(suchbegriff)`**, **`wohnortSpeichern(wohnort)`**, **`wohnortEntfernen()`**. Jede prüft die Eingabe erneut mit dem Schema und den Nutzer mit `getSessionState` aus PROJ-1. „Abgemeldet“ führt zur Umleitung nach `/anmelden?grund=abgelaufen`, „nicht erreichbar“ zu `dienst_nicht_erreichbar`; in beiden Fällen wird nichts geändert und nichts an Open-Meteo gesendet. Nach dem Speichern oder Entfernen folgt `revalidatePath('/einstellungen')` und `revalidatePath('/')`. Rückgabe: Ergebnis-Code und Meldung, bei der Suche zusätzlich die Treffer, bei ungültiger Eingabe die Feldmeldung. | `weather.schema.ts`, `weather.rules.ts`, `weather.data.ts`, `weather.integration.ts`, `src/features/auth/auth.data.ts` (`getSessionState`) |
| `src/features/weather/components/` | `home-location-section.tsx` (Client: Suchformular mit react-hook-form und Schema, Trefferliste, Anzeige des gespeicherten Orts, Ändern/Abbrechen/Entfernen, Toasts; jeder Aufruf einer Action fängt einen Fehler beim Aufruf selbst ab, wie nach BUG-1 in PROJ-3), `weather-card.tsx` (Server Component, wartet auf das `WetterErgebnis` und zeigt einen der drei Zustände), `weather-card-skeleton.tsx`, `weather-retry-button.tsx` (Client: „Erneut versuchen“ = `router.refresh()` im Übergang, ohne die ganze Seite neu zu laden; EC-11). | shadcn-Bausteine, `lucide-react`, `weather.schema.ts`, `weather.rules.ts`, `weather.actions.ts` |
| `src/features/habits/components/habit-list.tsx` (PROJ-3, **zwei optionale Props**) | `weather?: ReactNode` wird zwischen Seitenkopf und Gewohnheitskarte angezeigt. `outdoorNotice?: Promise<string \| null>` ist der Hinweistext für offene Outdoor-Gewohnheiten und wird an `HabitRow` durchgereicht. Ohne diese Props verhält sich alles wie bisher. | wie bisher |
| `src/features/habits/components/habit-row.tsx` (PROJ-3) + neu `outdoor-notice.tsx` | `HabitRow` zeigt `OutdoorNotice` nur bei „Draußen“ und heute offen. `OutdoorNotice` (Client) liest den Text mit `use()` aus dem Versprechen, in `Suspense` ohne Platzhalter. Bei `null` erscheint nichts. Weil das Abhaken die Zeile sofort neu zeichnet (`useOptimistic`), verschwindet der Hinweis beim Abhaken sofort und kommt beim Zurücknehmen wieder (AC-11). Das Feature `habits` kennt nur „ein Hinweistext“, nichts vom Wetter. | React, shadcn-freie Box mit Klassen laut Design-System |
| `src/app/(app)/page.tsx` (Dashboard) | Startet **zuerst** `dashboardWetterLaden()` ohne `await` und leitet daraus das Versprechen für den Hinweistext ab (Regeln aus `weather.rules.ts`). Dann lädt es wie bisher die Gewohnheiten. An `HabitList` gibt es `weather` (die `WeatherCard` in `Suspense` mit Skeleton) und `outdoorNotice`. Im Fehlerzweig der Gewohnheiten steht dieselbe Wetterkarte zwischen Seitenkopf und `HabitsError` (EC-10). | `weather.data.ts`, `weather.rules.ts`, Wetter-Komponenten, Habits wie bisher |
| `src/app/(app)/einstellungen/page.tsx` | Liest `wohnortLesen()` und zeigt `HomeLocationSection` an der markierten Stelle über „Konto“. | `weather.data.ts`, Wetter-Komponenten |
| `src/app/datenschutz/page.tsx` (PROJ-1) | Ein Satz wird ergänzt: Der Wohnort ist freiwillig und lässt sich jederzeit in den Einstellungen entfernen. An Open-Meteo gehen nur der Suchbegriff bzw. der Ort (AC-14). | wie bisher |
| `supabase/migrations/20261222000001_profiles_home_location.sql` | Drei Spalten und Prüfregeln in `profiles`, siehe Data Model. | — |

Die Tests liegen jeweils neben der Datei: `weather.rules.test.ts`, `weather.schema.test.ts`, `weather.integration.test.ts` (mit nachgebildetem `fetch`), `weather.data.test.ts`, `weather.actions.test.ts`, dazu eine Ergänzung in `habit-list.test.tsx` für den Hinweis.

### Wettercodes (WMO) → Zustand und Symbol

| Codes | Zustand (deutsch) | Symbol | Niederschlag jetzt? |
| --- | --- | --- | --- |
| 0 | Klar | Sun | nein |
| 1 | Überwiegend klar | Sun | nein |
| 2 | Teilweise bewölkt | CloudSun | nein |
| 3 | Bedeckt | Cloud | nein |
| 45, 48 | Nebel / Nebel mit Reif | CloudFog | nein |
| 51, 53, 55 | Leichter / mäßiger / starker Nieselregen | CloudDrizzle | ja |
| 56, 57 | Leichter / starker gefrierender Nieselregen | CloudDrizzle | ja |
| 61, 63, 65 | Leichter / mäßiger / starker Regen | CloudRain | ja |
| 66, 67 | Leichter / starker gefrierender Regen | CloudRain | ja |
| 71, 73, 75 | Leichter / mäßiger / starker Schneefall | CloudSnow | ja |
| 77 | Schneegriesel | CloudSnow | ja |
| 80, 81, 82 | Leichte / mäßige / heftige Regenschauer | CloudRain | ja |
| 85, 86 | Leichte / starke Schneeschauer | CloudSnow | ja |
| 95 | Gewitter | CloudLightning | ja |
| 96, 99 | Gewitter mit leichtem / starkem Hagel | CloudLightning | ja |
| unbekannter Code | Unbekannt | Cloud | nein |

### Hinweisregeln (rein, in `weather.rules.ts`)

- **Regen:** Niederschlag jetzt (Tabelle) **oder** Regenwahrscheinlichkeit heute (`precipitation_probability_max` des heutigen Tags) **≥ 50 %**. Genau 50 % zählt, 49 % nicht. Fehlt die Wahrscheinlichkeit, entscheidet allein der aktuelle Code (EC-8).
- **Frost:** aktuelle Temperatur **≤ 0,0 °C** **oder** Tagestiefstwert **≤ 0,0 °C**. Es zählt der ungerundete Wert: −0,4 °C ist Frost, obwohl die Anzeige „0°“ zeigt; 0,4 °C ist kein Frost. Fehlt das Tagestief, entscheidet allein die aktuelle Temperatur.
- **Beides** ergibt `regen_und_frost` mit dem kombinierten Satz aus AC-10.
- Ist das Ergebnis `kein_wohnort` oder `nicht_verfuegbar`, gibt es **keinen** Hinweis (AC-7, AC-8).

## Footprint

- **Code und Tests:** `src/features/weather/**` (neu); `src/features/habits/components/habit-list.tsx`, `habit-row.tsx` (Anschlussstellen), `outdoor-notice.tsx` (neu), `habit-list.test.tsx` (ergänzt); `src/app/(app)/page.tsx`, `src/app/(app)/einstellungen/page.tsx`, `src/app/datenschutz/page.tsx` (ergänzt).
- **Migrationen, Tabellen, Zugriffsregeln:** Migration `20261222000001_profiles_home_location.sql` fügt `profiles` drei Spalten und drei Prüfregeln hinzu. **Keine neue Tabelle und keine neue Zugriffsregel:** Die vorhandenen RLS-Regeln „Besitzer darf lesen“ und „Besitzer darf ändern“ aus PROJ-1 decken den Wohnort ab. Die Kontolöschung (PROJ-1) löscht das Profil samt Wohnort mit.
- **Umgebungsvariablen:** keine neuen. Open-Meteo braucht keinen Schlüssel.
- **Pakete:** keine neuen.
- **Anknüpfungspunkte:** Dashboard „/“ (Wetterkarte über der Gewohnheitskarte, Hinweis in der Gewohnheitszeile), Einstellungen „/einstellungen“ (Abschnitt „Wohnort“ über „Konto“), Datenschutzseite. Externe Dienste: `geocoding-api.open-meteo.com` (Ortssuche) und `api.open-meteo.com` (Vorhersage), beide nur vom App-Server aus angefragt.

## Quality and Failure Behavior

| AC/EC | Bedingung und messbare Grenze | Mechanismus | Geplanter Nachweis |
| --- | --- | --- | --- |
| AC-8 | Open-Meteo langsam, aus oder fehlerhaft: Gewohnheiten sofort nutzbar, Hinweisbox spätestens **5 s** nach dem Aufruf | Die Seite wartet nicht auf das Wetter (Streaming mit `Suspense`). Eine gemeinsame Frist von 5 s bricht die Anfrage ab, und das Versprechen wird mit `nicht_verfuegbar` erfüllt, nie abgelehnt. | Unit-Test von `dashboardWetterLaden` mit nachgebildetem `fetch`, der nie antwortet, und künstlicher Uhr: Ergebnis `nicht_verfuegbar` bei 5 s. `/qa`: `api.open-meteo.com` lokal sperren (hosts-Datei) und die Zeit bis zur Hinweisbox mit der Stoppuhr messen; die Gewohnheiten lassen sich vorher schon abhaken. |
| EC-3 | Ortssuche antwortet nicht innerhalb von 5 s | Abbruch nach 5 s in `orteSuchen`, Ergebnis `dienst_nicht_erreichbar` | Unit-Test mit hängendem `fetch` und künstlicher Uhr; `/qa` mit gesperrtem Host |
| EC-5 | Doppelklick auf einen Treffer oder zwei Tabs speichern verschiedene Orte: Name und Koordinaten gehören immer zum selben Ort, der zuletzt gespeicherte gilt | **Eine** Änderung setzt alle drei Felder gemeinsam (atomar). Die Prüfregel in der Datenbank erlaubt nur „alle drei gesetzt“ oder „alle drei leer“. Server Actions laufen pro Tab nacheinander. | Unit-Test der Data-Schicht (eine Änderung mit allen Feldern); `/qa`: direkte Änderung nur des Namens ohne Koordinaten → von der Datenbank abgelehnt; zwei Tabs nacheinander speichern, dann neu laden |
| AC-12 | An Open-Meteo gehen nur Suchbegriff bzw. Koordinaten; der Browser fragt Open-Meteo nie selbst an; gespeichert wird weder Suchbegriff noch Wetter | `weather.integration.ts` ist `server-only` und baut die Adresse aus einer festen Liste von Parametern. Kein Cookie, kein Nutzerbezug. Die Datenbank hat nur die drei Wohnort-Felder. | Unit-Test: Die abgefragte Adresse enthält genau die erlaubten Parameter und keine Nutzer-ID oder E-Mail. `/qa`: Im Netzwerk-Tab des Browsers gibt es keine Anfrage an `*.open-meteo.com`, und das Profil enthält nach einer Suche keinen Suchbegriff. |
| AC-13 | A kann den Wohnort von B weder lesen noch setzen noch entfernen, auch direkt über die Supabase-Schnittstelle; anonym bekommt man nichts | vorhandene RLS auf `profiles` (nur der Besitzer darf lesen und ändern; keine Regel für Anlegen, Löschen oder anonyme Zugriffe) | `/qa`: mit As Sitzung Bs Profil abfragen (0 Zeilen) und ändern (0 betroffene Zeilen); anonyme Abfrage liefert 0 Zeilen (Skript wie `scripts/qa-rls-habits.mjs`) |
| AC-9–AC-11, EC-6, EC-8 | Hinweis genau bei den Grenzwerten 50 % und 0,0 °C, Schnee zählt als Niederschlag, fehlende Werte werden sicher behandelt | reine Regeln in `weather.rules.ts` | Unit-Tests: 49 % / 50 %; 0,4 °C / 0,0 °C / −0,4 °C; Code 71 ohne Wahrscheinlichkeit → Regen; Code 45 → kein Regen; Regen und Frost → kombinierter Satz; fehlende Tageswerte → „–“ und Entscheidung nur aus den aktuellen Werten |
| AC-11 | Hinweis verschwindet beim Abhaken sofort und kommt beim Zurücknehmen wieder | `OutdoorNotice` hängt am optimistisch angezeigten Zustand „heute offen“ | Komponenten-Test in `habit-list.test.tsx`; `/qa` im Browser |
| EC-7 | Tageswerte und „Stand“ gelten in der Ortszeit des Wohnorts | `timezone=auto` und `forecast_days=1`: Open-Meteo liefert „heute“ und `current.time` in Ortszeit. „Stand“ wird aus `current.time` gelesen, nicht aus der Serveruhr. | Unit-Test der Regel „Stand“ mit einer Antwort aus einer anderen Zeitzone; `/qa` mit einem Wohnort in New York |
| PRD-Ziel | Der Weg „Registrierung → erste abgehakte Gewohnheit unter 2 Minuten“ wird nicht länger | Der Wohnort ist freiwillig, und die Wetterkarte blockiert nichts | `/qa`: einmal von Hand mit Stoppuhr, wie bei PROJ-3 |

**Fehlerarten an den Schnittstellen:**

| Art | Behandlung |
| --- | --- |
| Erwartete Ablehnung (Suchbegriff zu kurz oder zu lang, ungültige Wohnort-Werte) | Die Action gibt `ungueltige_eingabe` mit Feldmeldung zurück, ohne Exception. Die Meldung erscheint am Suchfeld (EC-2). Ungültige Wohnort-Werte können nur durch eine manipulierte Anfrage entstehen. Sie werden abgelehnt, und es erscheint die allgemeine Meldung „Konnte nicht gespeichert werden, bitte erneut versuchen.“ |
| Keine Treffer (EC-1) | `keine_treffer`, ein normaler Zustand: Text unter dem Feld, der bisherige Wohnort bleibt unverändert. |
| Open-Meteo nicht erreichbar, zu langsam, fehlerhafte Antwort (AC-8, EC-3) | Die Integration übersetzt jeden dieser Fälle in `dienst_nicht_erreichbar`. Bei der Suche erscheint die Meldung aus EC-3, auf dem Dashboard die Karte „nicht verfügbar“. Keine automatische Wiederholung, nur über „Erneut versuchen“ bzw. eine neue Suche. Ein Eintrag im Server-Log mit der Art des Fehlers (Abbruch, HTTP-Status, Schema), **ohne** Suchbegriff, Koordinaten oder Ortsnamen. |
| Supabase nicht erreichbar beim Lesen, Speichern oder Entfernen (EC-4) | Die Data-Schicht gibt `dienst_nicht_erreichbar` zurück. In den Einstellungen erscheint ein Toast mit der Meldung aus EC-4, und der Abschnitt zeigt weiter den bisherigen Stand. Auf dem Dashboard wird das zu `nicht_verfuegbar`, die Gewohnheiten laden davon unabhängig. Kann die Einstellungsseite den Wohnort nicht lesen, zeigt sie einen Alert mit „Erneut versuchen“, und der Rest der Seite bleibt nutzbar. |
| Nicht angemeldet / Sitzung abgelaufen | Die Action ändert nichts, fragt Open-Meteo nicht an und leitet nach `/anmelden?grund=abgelaufen` um (wie PROJ-1/PROJ-3). Ist der Auth-Dienst nicht erreichbar, kommt `dienst_nicht_erreichbar` (wie nach BUG-2). |
| Verbindung beim Aufruf einer Action abgebrochen | Der Aufruf im Browser fängt den Fehler ab (`unstable_rethrow` zuerst, wie in PROJ-3). Es erscheint die passende Meldung, und kein Ladezustand bleibt hängen. |
| Unerwarteter Fehler | In `dashboardWetterLaden` wird er abgefangen und zu `nicht_verfuegbar`, damit das Wetter nie das Dashboard zerlegt. In den Actions fällt er bis zur Fehlerseite von Next.js durch. Ein Log-Eintrag ohne Ortsdaten. |

## Data Model

### Profil (`profiles`) – drei neue Spalten

```
Neu in jedem Profil (alle drei optional, Standard leer):
- Wohnort-Anzeigename (home_label): Text, getrimmt, 1–200 Zeichen,
  z. B. „Frankfurt am Main, Hessen, Deutschland“
- Wohnort-Breite (home_latitude): Kommazahl, −90 bis 90 (Ortsmitte aus der Ortssuche, kein GPS)
- Wohnort-Länge (home_longitude): Kommazahl, −180 bis 180

Prüfregeln in der Datenbank:
- Entweder alle drei gesetzt oder alle drei leer (EC-5: nie ein halber Wohnort)
- Anzeigename ohne Leerzeichen am Rand, Länge 1–200
- Breite und Länge im gültigen Bereich

Bestehend (PROJ-1): ID = Konto, angelegt am, geändert am (set_updated_at wird bei jeder Änderung aktualisiert).

Zugriff: Nur der Besitzer liest und ändert sein Profil, also auch seinen Wohnort (vorhandene RLS).
  Es gibt keine Regel zum Anlegen oder Löschen (das Profil entsteht mit dem Konto und geht mit ihm).
Anonym: kein Zugriff.
Aufbewahrt: bis der Nutzer den Wohnort entfernt (alle drei Felder leer) oder sein Konto löscht.
Nicht gespeichert: Suchbegriff, Trefferlisten, ID des Orts bei Open-Meteo, Zeitzone, Wetterdaten.
```

### Werte, die nur durch die App laufen (nicht gespeichert)

```
Treffer (Ergebnis der Ortssuche, max. 5):
- Anzeigename (Text, aus Name, Region und Land; leere oder doppelte Teile entfallen)
- Name (Text, für die erste Zeile), Zusatz (Text „Region, Land“, für die zweite Zeile)
- Breite, Länge (Zahlen)

WetterErgebnis (eins von):
- kein_wohnort
- nicht_verfuegbar
- ok mit:
    Ortsname (Text, der Name aus dem Wohnort bis zum ersten Komma)
    Temperatur jetzt (Zahl, °C; Anzeige gerundet)
    Zustand (Text) und Symbolschlüssel (aus der Code-Tabelle)
    Tageshoch, Tagestief (Zahl oder fehlt), Regenwahrscheinlichkeit heute (0–100 oder fehlt)
    Stand (Text „HH:MM“, Ortszeit)
    Hinweisart (regen, frost, regen_und_frost oder keine)
  Fehlt die aktuelle Temperatur oder der aktuelle Code, gilt nicht_verfuegbar (EC-8).
```

## Behaviors & Access

```
Lesen (Server-Seiten, ohne Action):
- wohnortLesen – der eigene Wohnort oder „keiner“. RLS liefert nur die eigene Profilzeile; die Abfrage filtert zusätzlich nach der Nutzer-ID.
- dashboardWetterLaden – Wohnort lesen, kein Wohnort → kein_wohnort (keine Anfrage an Open-Meteo);
    sonst Vorhersage für die gespeicherten Koordinaten holen → ok / nicht_verfuegbar. Frist 5 s, nie abgelehnt.

Server Actions (alle: nur angemeldet, Eingabe auf dem Server erneut geprüft):
- ortSuchen(Suchbegriff)
    gültig → Ortssuche bei Open-Meteo → ok mit 1–5 Treffern / keine_treffer / dienst_nicht_erreichbar
    ungültig → ungueltige_eingabe mit Feldmeldung (EC-2), keine Anfrage an Open-Meteo
    Speichert nichts.
- wohnortSpeichern(Anzeigename, Breite, Länge)
    gültig → alle drei Felder der eigenen Profilzeile in einer Änderung setzen → ok (AC-3, AC-4)
    danach Neuaufbau von „/einstellungen“ und „/“
    ungültig → ungueltige_eingabe · Datenbank nicht erreichbar oder 0 Zeilen → dienst_nicht_erreichbar (EC-4)
- wohnortEntfernen()
    alle drei Felder der eigenen Profilzeile leeren → ok (AC-5); war schon keiner gesetzt, ist das kein Fehler
    danach Neuaufbau von „/einstellungen“ und „/“

Abgelehnt wird: jede Aktion ohne gültige Sitzung, jede Änderung an einem fremden Profil (RLS: 0 Zeilen),
jeder halbe Wohnort (Prüfregel der Datenbank), jeder Wert außerhalb der Bereiche.
Die Nutzer-ID kommt nie aus dem Browser, sondern immer aus der Sitzung.
```

## Dependencies

Keine neuen Pakete. Genutzt werden die vorhandenen:
- `@supabase/ssr`, `@supabase/supabase-js`: Profil lesen und ändern mit der Sitzung des Nutzers
- `zod`, `react-hook-form`, `@hookform/resolvers`: Prüfung von Suchfeld, Wohnort und Antworten von Open-Meteo
- `sonner`: Toasts
- `lucide-react`: Wetter- und Ortssymbole
- eingebautes `fetch` (Node) mit Abbruchsignal: Anfragen an Open-Meteo; kein SDK

## Settings the user makes

Keine. Die Migration wird wie bisher mit `supabase db push` auf das eine Cloud-Projekt gebracht (Strategie `single`). Open-Meteo braucht weder Konto noch Schlüssel.

## Technical Decisions

| Entscheidung | Begründung | Erwogene Alternative | Kompromiss | Datum |
| --- | --- | --- | --- | --- |
| Wohnort als drei Spalten im vorhandenen Profil | Das Datenmodell sieht den Wohnort im Profil vor (genau eins pro Konto). RLS und die Kontolöschung gelten damit ohne neue Regel. | eigene Tabelle `home_locations` | Das Profil wird breiter. Mehrere Orte bräuchten später eine Migration, sind aber ausgeschlossen (Spec). | 2026-12-20 |
| Prüfregel „alle drei oder keins“ plus eine einzige Änderung | **Garantie für EC-5:** Es kann nie ein Name ohne Koordinaten oder mit den Koordinaten eines anderen Orts entstehen, auch nicht bei zwei Tabs oder direkten Aufrufen. Der zuletzt gespeicherte Ort gilt vollständig. | Felder einzeln speichern | – | 2026-12-20 |
| Alle Anfragen an Open-Meteo vom App-Server, nie vom Browser | Erfüllt AC-12: Open-Meteo sieht nur die Server-Adresse, nicht die IP des Nutzers. Die Antwort wird an einer Stelle geprüft (SEC-02). Der Browser braucht keine Freigabe für eine fremde Adresse. | Browser fragt Open-Meteo direkt an | Ein Umweg über den Server, bei der Nutzerzahl unerheblich. Alle Nutzer teilen sich das Kontingent der Server-Adresse im kostenlosen Plan von Open-Meteo. Bei unter 20 Nutzern reicht das weit. | 2026-12-20 |
| Ortssuche als Server Action, nur für Angemeldete | gleiches Muster wie der Rest der App. Die Prüfung der Sitzung verhindert, dass der Server als offene Weiterleitung zu Open-Meteo dient. | eigener Route Handler (GET) | Eine Suche ist streng genommen keine Änderung. Server Actions laufen pro Tab nacheinander, was bei Suchen auf Knopfdruck nicht stört. | 2026-12-20 |
| Keine eigene Bremse für die Ortssuche | Nur Angemeldete können suchen, unter 20 Nutzer, Suche nur auf Knopfdruck. Open-Meteo begrenzt selbst. | Zähler pro Nutzer wie bei der Login-Bremse | Ein Nutzer könnte das Tageskontingent mit einem Skript aufbrauchen; dann ist nur das Wetter weg, nicht die App (AC-8). **Neu bewerten** bei einer Veröffentlichung. | 2026-12-20 |
| Dashboard wartet nicht auf das Wetter: Versprechen + `Suspense` (Streaming) | Erfüllt AC-8: Die Gewohnheiten sind sofort da. Ein einziges Laden liefert Karte und Hinweise, der Hinweis wird über `use()` in der Zeile gelesen. | Wetter im Browser nachladen (eigener Aufruf nach dem Rendern) | Das Versprechen darf nie abgelehnt werden. Deshalb fängt `dashboardWetterLaden` alles ab, und ein Test sichert das ab. | 2026-12-20 |
| Eine gemeinsame Frist von 5 s ab Aufruf, mit Abbruch der Anfrage | Die Spec misst ab dem Aufruf, nicht ab der Anfrage an Open-Meteo. Die Frist umfasst daher auch das Lesen des Profils. Der Abbruch verhindert, dass hängende Anfragen den Server belasten. | Frist nur für die Anfrage an Open-Meteo | Bei langsamem Supabase bleibt Open-Meteo weniger Zeit, dann zeigt die Karte eher „nicht verfügbar“. | 2026-12-20 |
| Kein Zwischenspeicher für das Wetter (`no-store`) | Produktentscheidung „bei jedem Aufruf frisch“, das Datenmodell speichert kein Wetter. | Zwischenspeicher von Next.js für ein paar Minuten | Jedes Neuladen der Seite, auch nach einem Haken (`revalidatePath('/')`), fragt Open-Meteo erneut an. Bei unter 20 Nutzern unkritisch. Während der Antwort bleibt die alte Karte sichtbar, weil React beim Neuaufbau keine schon gezeigte Karte durch den Platzhalter ersetzt. **Neu bewerten** bei einer Veröffentlichung. | 2026-12-20 |
| Hinweis über die Props `weather` und `outdoorNotice` in `HabitList`, zusammengesetzt im Dashboard | Die Features bleiben getrennt: `habits` kennt nur „ein Hinweistext“, `weather` kennt keine Gewohnheiten. Die Routing-Datei verbindet beide, wie es die Stack-Anleitung vorsieht. Das Verhalten von PROJ-3 bleibt ohne die Props unverändert. | `habits` importiert `weather` direkt | Zwei zusätzliche optionale Props in PROJ-3-Code. Das ist eine Anschlussstelle, keine Änderung am Vertrag von PROJ-3. | 2026-12-20 |
| Wohnort-Werte aus dem Browser übernehmen, aber auf dem Server streng prüfen | Der Treffer kommt aus der eigenen Suche. Ein manipulierter Wert betrifft nur das eigene Profil, und die Prüfung (Länge, Bereiche, alle drei) verhindert unsinnige Daten. | Nur die ID des Orts senden und auf dem Server über `/v1/get?id=` neu auflösen | Ein Nutzer könnte sich einen erfundenen Namen zu echten Koordinaten speichern; das schadet nur ihm. Spart eine zweite Anfrage und eine zweite Fehlerquelle beim Speichern. | 2026-12-20 |
| `timezone=auto` und `forecast_days=1` bei der Vorhersage | Erfüllt EC-7: „heute“ und „Stand“ gelten in der Ortszeit des Wohnorts, ohne die Zeitzone zu speichern. Ein Tag genügt für die Karte. | Zeitzone aus der Ortssuche speichern | – | 2026-12-20 |
| Feste Code-Tabelle für Zustand und Symbol in `weather.rules.ts` | Open-Meteo liefert nur Zahlen (WMO-Codes, laut Open-Meteo-Doku). Eine eigene deutsche Tabelle ist testbar und vollständig. Unbekannte Codes fallen auf „Unbekannt“ und gelten nicht als Niederschlag. | Zustand aus einer weiteren API | Neue Codes von Open-Meteo erscheinen als „Unbekannt“, bis die Tabelle ergänzt wird. | 2026-12-20 |
| Antworten von Open-Meteo mit Zod prüfen, unpassende Treffer verwerfen | SEC-02: Externe Antworten sind unvertrauenswürdig. Ohne Prüfung könnte eine veränderte Antwort die Seite zerlegen. | Antwort ungeprüft verwenden | Ändert Open-Meteo sein Format, zeigt die App „nicht verfügbar“ statt falscher Werte. Das ist gewollt. | 2026-12-20 |
| Keine Ortsdaten im Server-Log | Datensparsamkeit (Art. 5 DSGVO). Für die Fehlersuche genügt die Art des Fehlers. | Suchbegriff mitloggen | Die Fehlersuche bei einzelnen Orten ist schwerer. | 2026-12-20 |
| Grenze „Frost“ am ungerundeten Wert | Die Spec sagt „0 °C oder darunter“. Bei −0,4 °C kann es glatt sein, auch wenn die Karte „0°“ zeigt. | am angezeigten, gerundeten Wert | Die Karte kann „0°“ mit und ohne Frosthinweis zeigen (−0,4 °C bzw. 0,4 °C). Das passt zur Wirklichkeit. | 2026-12-20 |

## Open Questions

- [ ] keine

## Notizen aus `/build`

- **Gebaut ohne Sub-Agenten:** Die `[P]`-Aufgaben liefen nacheinander in einem Kontext, wie bei PROJ-1 und PROJ-3. Ebenen, Dateigrenzen und Prüfungen blieben wie geplant.
- **Symbol im Wetterhinweis:** Die Box zeigt ein neutrales Info-Symbol statt CloudRain bzw. Snowflake. Die Anschlussstelle `outdoorNotice` liefert laut Design nur einen Text, und das Feature `habits` soll die Hinweisart nicht kennen. Der Text sagt, ob Regen, Frost oder beides angesagt ist.
- **Lesen ohne zusätzlichen Nutzerfilter:** `wohnortLesen` verlässt sich wie `habits.data` allein auf RLS, die höchstens die eigene Profilzeile liefert. Für einen zusätzlichen Filter müsste die Seite die Sitzung ein zweites Mal beim Auth-Server prüfen. Schreiben filtert zusätzlich nach der Nutzer-ID aus der Sitzung der Action.
- **„−0°“:** Ein Template-String gibt −0 ohnehin als „0“ aus, eine Sonderbehandlung ist überflüssig. Der Test sichert das Verhalten trotzdem ab.
- **Tests mit `use()`:** React 19 löst ein nachgeliefertes Versprechen in Tests nur innerhalb von `act()` auf. Die Komponenten-Tests rendern deshalb mit `await act(...)`.
- **Abschnitt „Wohnort“:** Die Komponente ist mit dem gespeicherten Ort als `key` eingebunden. Nach Speichern oder Entfernen startet sie daher frisch, ohne alte Trefferliste.
- **Wetterkarte:** Sie hat die Rolle „region“ mit dem Namen „Wetter in [Ort]“, damit Screenreader sie als eigenen Bereich ansagen.

