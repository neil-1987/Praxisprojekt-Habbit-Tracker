# PROJ-3 — Technisches Design: Gewohnheiten

> Das technische Design (das WIE) für PROJ-3. Zwei Leser: der PM (gibt frei) und `/build` (baut danach). Kein Code, aber so genau, dass nichts geraten werden muss.
> Owner: `/architecture`. Der Vertrag (das WAS) steht in `spec.md`, die Aufgaben in `tasks.md`.
> Kein Status- oder Datumsfeld hier, der Status steht nur in `features/INDEX.md`.

## Überblick in einem Absatz

Das Dashboard unter „/“ ist eine **Server-Seite**: Sie holt beim Aufruf die Gewohnheiten und Erledigungen des angemeldeten Nutzers direkt aus Supabase und gibt sie an eine **Liste im Browser** weiter. Anlegen, Bearbeiten, Löschen und Abhaken laufen als **Server Actions**, wie schon Anmeldung und Registrierung in PROJ-1. Streak und Wochenreihe werden **nicht gespeichert**, sondern von einer reinen Rechenregel aus den Erledigungstagen berechnet. Diese Regel läuft auf dem Server und im Browser, deshalb aktualisiert sich die Anzeige beim Abhaken sofort, noch bevor der Server antwortet. Die **Datenbank schützt sich selbst**:
- Row Level Security: jeder sieht nur seine eigenen Zeilen.
- Pro Gewohnheit und Tag gibt es höchstens eine Erledigung.
- Abgehakt und zurückgenommen werden kann nur „heute“ nach deutscher Zeit.
- Es entstehen nie mehr als 20 Gewohnheiten pro Nutzer.

Das gilt auch, wenn jemand die App umgeht. Die neue **Kopfzeile** sitzt im geschützten Layout und erscheint damit auf allen geschützten Seiten.

## Component Structure

```
Geschütztes Layout (alle angemeldeten Seiten)            src/app/(app)/layout.tsx
+-- Kopfzeile (neu)
|   +-- Logo „Habit-Tracker“ → „/“
|   +-- rechts: Link „Einstellungen“ (ghost) · Abmelden-Knopf (aus PROJ-1)
+-- Inhalt (mittig, max. 720 px)

/  – Dashboard                                           src/app/(app)/page.tsx
+-- Seitenkopf
|   +-- Titel „Heute“
|   +-- Untertitel: Datum („Sonntag, 20. Dezember“) · „2 von 5 noch offen“ / „Alles erledigt“
|   +-- rechts: Button „Neue Gewohnheit“ (primär) – nur wenn mindestens 1 Gewohnheit existiert
|       +-- bei 20 Gewohnheiten deaktiviert + Hinweis „Maximal 20 Gewohnheiten“ darunter (AC-5)
+-- Karte „Gewohnheiten“
    +-- [Laden]   3 Skeleton-Zeilen (der Seitenkopf ist schon da)
    +-- [Fehler]  Alert „Deine Gewohnheiten konnten nicht geladen werden.“ + „Erneut versuchen“ (EC-3)
    +-- [Leer]    Symbol · „Du hast noch keine Gewohnheiten. Leg deine erste an!“ · Button „Erste Gewohnheit anlegen“ (primär) (AC-2)
    +-- [Liste]   eine Zeile je Gewohnheit, Reihenfolge des Anlegens (AC-1)
        +-- Gewohnheitszeile
            +-- runde Checkbox 32 px (offen: Ring Primär · erledigt: gefüllt „Erledigt“ mit Häkchen)
            |     Bedienhilfe-Name: „‚Lesen‘ für heute abhaken“ / „… Abhaken zurücknehmen“
            +-- Name (erledigt: gedämpft + durchgestrichen)
            +-- Chip „Draußen“ mit Sonnen-Symbol (nur wenn Draußen)
            +-- Streak „🔥 3“ (gleich breite Ziffern), Bedienhilfe „Streak: 3 Tage“
            +-- Wochenreihe: 7 Punkte Mo–So + „x/7 diese Woche“ (AC-10)
            |     erledigt = gefüllt Primär · verpasst = Ring · heute = Ring/gefüllt mit Hervorhebung (Fokusring-Stil)
            |     ohne Wertung (Zukunft, vor dem Anlegen) = blass 30 %
            |     jeder Punkt mit Bedienhilfe-Text, z. B. „Mittwoch: erledigt“; nicht anklickbar
            +-- Menü „⋯“ (DropdownMenu): „Bearbeiten“ · „Löschen“

Dialoge (shadcn Dialog / AlertDialog)
+-- Gewohnheit anlegen / bearbeiten (gleiches Formular)
|   +-- Feld „Name“ (Meldung darunter, Zähler „x/50“)
|   +-- Schalter „Draußen“ (Switch) mit Hilfetext „Für den Wetterhinweis“
|   +-- Formular-Meldung (Obergrenze erreicht / gibt es nicht mehr / Dienst nicht erreichbar)
|   +-- „Abbrechen“ · „Speichern“ (primär, beim Senden deaktiviert)
+-- Löschen bestätigen (AlertDialog)
    +-- „‚Lesen‘ und alle Erledigungen werden endgültig gelöscht.“
    +-- „Abbrechen“ · „Löschen“ (Fehlerfarbe, beim Senden deaktiviert)

Rückmeldungen (sonner Toast): „Gewohnheit angelegt“, „Gewohnheit gespeichert“, „Gewohnheit gelöscht“,
„Konnte nicht gespeichert werden, bitte erneut versuchen“ (EC-2), „Diese Gewohnheit gibt es nicht mehr“ (EC-5)
```

Benutzt werden nur vorhandene shadcn-Bausteine: `card`, `button`, `checkbox`, `dialog`, `alert-dialog`, `dropdown-menu`, `field`, `input`, `label`, `switch`, `badge`, `alert`, `skeleton`, `sonner`, `tooltip`. Die runde 32-px-Checkbox ist die shadcn-`checkbox` mit Klassen laut `docs/design-system.md`, keine eigene Komponente.

## Code Structure

| Modul / Pfad | Aufgabe und Schnittstelle | Erlaubte Abhängigkeiten |
| --- | --- | --- |
| `src/features/habits/habits.schema.ts` | Prüfregeln (rein): Gewohnheit anlegen/bearbeiten (Name wird getrimmt, danach 1–50 Zeichen; Draußen ja/nein), Erledigung setzen (Gewohnheits-ID als UUID, Ziel „erledigt“ ja/nein), Löschen (UUID). Deutsche Feldmeldungen: „Bitte gib einen Namen ein“, „Höchstens 50 Zeichen“. | Zod |
| `src/features/habits/habits.rules.ts` | Reine Regeln, Zeit kommt als Eingabe: **heute in Europe/Berlin** aus einem Zeitpunkt; **Streak** aus Erledigungstagen + heute; **Wochenreihe** (Mo–So der Woche von heute, je Tag einer der Zustände `erledigt`, `verpasst`, `heute_offen`, `heute_erledigt`, `ohne_wertung`) aus Erledigungstagen + Anlegetag + heute, dazu die Zahl „x/7“; **offen-Zähler** „x von y noch offen“; Übersetzung der Ergebnis-Codes in deutsche Meldungen. Ergebnis-Codes: `ok`, `ungueltige_eingabe`, `obergrenze_erreicht`, `nicht_gefunden`, `dienst_nicht_erreichbar`. | nur Typen und `habits.schema.ts` |
| `src/features/habits/habits.data.ts` | Nur Server (`server-only`): `listHabitsWithCompletions()` (alle Gewohnheiten des Nutzers, aufsteigend nach Anlegezeit, dazu alle ihre Erledigungstage), `createHabit`, `updateHabit`, `deleteHabit`, `setCompletion(habitId, erledigt)`. Spricht nur über den Server-Client aus `src/lib/supabase/server.ts` mit der Sitzung des Nutzers, also gilt RLS. Übersetzt Datenbank-Fehler in Ergebnis-Codes (siehe Fehlerarten). | `src/lib/supabase/server.ts`, `habits.rules.ts` |
| `src/features/habits/habits.actions.ts` | Server Actions (`'use server'`): `gewohnheitAnlegen`, `gewohnheitBearbeiten`, `gewohnheitLoeschen`, `erledigungSetzen`. Jede prüft die Eingabe erneut mit dem Schema, holt den Nutzer mit `getCurrentUser` (ohne Nutzer → Umleitung zu `/anmelden?grund=abgelaufen`, nichts wird geändert), ruft die Data-Schicht und danach `revalidatePath('/')`. Rückgabe: Ergebnis-Code + Meldung (+ Feldfehler). | `habits.schema.ts`, `habits.rules.ts`, `habits.data.ts`, `src/features/auth/auth.data.ts` (`getCurrentUser`) |
| `src/features/habits/components/` | `habit-list.tsx` (Client: hält die Liste, setzt Haken sofort per `useOptimistic`, rechnet Streak/Woche/Zähler mit `habits.rules.ts` neu), `habit-row.tsx`, `week-row.tsx`, `habit-form-dialog.tsx` (react-hook-form + Schema, für Anlegen und Bearbeiten), `delete-habit-dialog.tsx`, `habits-empty.tsx`, `habits-error.tsx` (Alert mit „Erneut versuchen“ = Seite neu laden über den Router), `dashboard-header.tsx` (Titel, Datum, Zähler, Button „Neue Gewohnheit“, Hinweis bei 20). | shadcn-Bausteine, `habits.schema.ts`, `habits.rules.ts`, `habits.actions.ts` |
| `src/app/(app)/page.tsx` | Dashboard (Server Component): berechnet „heute“ (Berlin) einmal, ruft `listHabitsWithCompletions`, gibt Daten + heute an die Komponenten. Bei Ladefehler → `habits-error`. Ersetzt die Platzhalter-Startseite aus PROJ-1. | Feature-Komponenten, `habits.data.ts`, `habits.rules.ts` |
| `src/app/(app)/loading.tsx` | Skeleton für die Gewohnheitskarte während des Ladens. | shadcn `skeleton` |
| `src/app/(app)/_components/app-header.tsx` | Kopfzeile des App-Rahmens: Logo → „/“, Link „Einstellungen“, `LogoutButton` aus PROJ-1. Liegt beim Routing, weil sie Rahmen und Auth-Feature zusammensetzt (geteilte Module dürfen keine Features importieren). | `src/features/auth/components/logout-button.tsx`, shadcn `button` |
| `src/app/(app)/layout.tsx` | Bindet die Kopfzeile über dem Inhalt ein. Prüfung des Nutzers bleibt wie in PROJ-1. | `app-header.tsx`, `auth.data.ts` |
| `supabase/migrations/20261221000001_habits.sql` | Tabellen, Regeln und Datenbank-Schutz, siehe Data Model. | — |

Tests liegen jeweils neben der Datei (`habits.rules.test.ts`, `habits.schema.test.ts`, `habits.actions.test.ts` …). Die Rechenregeln (Streak, Woche, Tageswechsel, Zeitumstellung) werden mit festen Zeitpunkten als Eingabe getestet.

## Footprint

- **Code und Tests:** `src/features/habits/**`, `src/app/(app)/page.tsx` (ersetzt), `src/app/(app)/loading.tsx` (neu), `src/app/(app)/_components/app-header.tsx` (neu), `src/app/(app)/layout.tsx` (Kopfzeile eingebunden).
- **Migrationen, Tabellen, Zugriffsregeln:** Migration `20261221000001_habits.sql`: Tabellen `habits` und `habit_completions`, je RLS mit Regeln nur für den Besitzer, Index auf `habits (user_id, created_at)`, Datenbank-Trigger für die Obergrenze 20 (`enforce_habit_limit`), Wiederverwendung von `set_updated_at` aus PROJ-1. Keine Änderung an `delete_own_account`: Gewohnheiten und Erledigungen hängen per „mitlöschen“ am Konto.
- **Umgebungsvariablen:** keine neuen (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` wie gehabt).
- **Pakete:** keine neuen.
- **Anknüpfungspunkte:** Route „/“ in der Route Group `(app)`, geschütztes Layout (Kopfzeile, siehe `docs/app-shell.md`), Supabase-Datenbank. PROJ-2 knüpft später an `habits.is_outdoor` und an eine freie Stelle über der Gewohnheitskarte (Wetterkarte) an.

## Quality and Failure Behavior

| AC/EC | Bedingung und messbare Grenze | Mechanismus | Geplanter Nachweis |
| --- | --- | --- | --- |
| AC-8 | Haken, Streak, Wochenpunkt und Zähler ändern sich sofort beim Klick, ohne Neuladen | `useOptimistic` in `habit-list`; Neuberechnung mit denselben Regeln wie auf dem Server | `/qa` im Browser; Unit-Tests der Regeln |
| AC-9, EC-6, EC-7 | Streak und Woche richtig an Tages-, Wochen- und Zeitumstellungsgrenzen | reine Regeln mit Zeitpunkt als Eingabe, Tag immer in Europe/Berlin | Unit-Tests: Mo–Mi erledigt/Do offen → 3; Do-Haken → 4; Fr nach offenem Do → 0; Streak über Sonntag/Montag; 23:59 vs. 00:01 Berlin; Nacht der Zeitumstellung (März/Oktober) |
| AC-11 | Nutzer A bekommt von B keine Zeile, kann nichts anlegen, ändern, abhaken, löschen; anonym: nichts | RLS auf beiden Tabellen nur für den Besitzer; Erledigung muss zu einer eigenen Gewohnheit gehören | `/qa`: Abfragen und Änderungen mit As Sitzung gegen Bs IDs über die Supabase-Schnittstelle; anonyme GET-Abfrage |
| EC-1 | höchstens eine Erledigung pro Gewohnheit und Tag, auch bei Doppelklick oder zwei Tabs | Primärschlüssel aus Gewohnheit + Tag; die Action sendet den **Zielzustand** (erledigt ja/nein), nicht „umschalten“; Next.js arbeitet Server Actions pro Tab nacheinander ab, der letzte Klick wird zuletzt ausgeführt | Unit-Test der Action (zweimal „erledigt“ → ein Eintrag); `/qa`: schnelles Mehrfachklicken, danach Neuladen |
| EC-4 | nie mehr als 20 Gewohnheiten, auch bei gleichzeitigem Anlegen | Datenbank-Trigger vor dem Anlegen: sperrt das Profil des Nutzers für die Dauer der Transaktion, zählt, lehnt die 21. ab | `/qa`: 20 anlegen, 21. direkt über die Schnittstelle → abgelehnt; zwei gleichzeitige Anlage-Anfragen bei 19 |
| EC-6 | ein Haken nach Mitternacht zählt für den neuen Tag | den Tag setzt die **Datenbank** (heute in Europe/Berlin), nicht der Browser; nach jeder Action rendert die Seite neu mit dem neuen „heute“ | Unit-Test der Regeln; `/qa`: Regel in der Datenbank prüfen |
| PRD-Ziel | von der Registrierung zur ersten abgehakten Gewohnheit unter 2 Minuten | kürzester Weg AC-2 → AC-3 → AC-8, keine Zwischenseite | `/qa`: einmal von Hand mit Stoppuhr |

**Fehlerarten an den Schnittstellen:**

| Art | Behandlung |
| --- | --- |
| Erwartete Ablehnung (ungültige Eingabe, Obergrenze erreicht) | Action gibt Ergebnis-Code + deutsche Meldung zurück, keine Exception. Ungültige Eingabe → Meldung am Namensfeld (AC-4). Obergrenze (Trigger lehnt ab) → Formular-Meldung „Maximal 20 Gewohnheiten“, der Dialog bleibt offen, die Liste wird neu geladen (EC-4). |
| Gewohnheit nicht (mehr) vorhanden / fremd (EC-5, AC-11) | Bearbeiten/Löschen betrifft 0 Zeilen, Erledigung scheitert an der Zuordnung → `nicht_gefunden` → Toast „Diese Gewohnheit gibt es nicht mehr“, Liste wird neu geladen. Fremde und gelöschte IDs sehen gleich aus, die App verrät nicht, ob es die ID gibt. |
| Nicht angemeldet / Sitzung abgelaufen | Action ändert nichts und leitet zu `/anmelden?grund=abgelaufen` um (wie PROJ-1, EC-3 dort). |
| Supabase nicht erreichbar beim Abhaken (EC-2) | Data-Schicht gibt `dienst_nicht_erreichbar` zurück; `useOptimistic` fällt auf den Serverstand zurück, das Kästchen samt Streak und Zähler springt zurück, Toast „Konnte nicht gespeichert werden, bitte erneut versuchen“. Keine automatische Wiederholung. |
| Supabase nicht erreichbar beim Laden (EC-3) | Seite fängt den Fehler der Data-Schicht ab und zeigt `habits-error` in der Karte; Kopfzeile und Seitenkopf bleiben (der Zähler entfällt). „Erneut versuchen“ lädt die Seite neu. |
| Unerwarteter Fehler | Fällt bis zur Fehlerseite von Next.js durch; ein Eintrag im Server-Log ohne Gewohnheitsnamen. |

## Data Model

### Gewohnheit (`habits`) – neu
```
Jede Gewohnheit hat:
- ID (UUID, Primärschlüssel, wird automatisch erzeugt)
- Besitzer (UUID, Pflicht) → das Konto in Supabase Auth. Wird das Konto gelöscht, wird die Gewohnheit mitgelöscht.
  Wird beim Anlegen von der Datenbank auf den angemeldeten Nutzer gesetzt (Standardwert = angemeldete Nutzer-ID);
  RLS lehnt jeden anderen Wert ab.
- Name (Text, Pflicht, Länge 1–50 nach Entfernen der Leerzeichen am Rand; die Datenbank prüft das zusätzlich:
  kein Rand-Leerzeichen, Länge 1–50). Doppelte Namen erlaubt.
- Draußen (ja/nein, Pflicht, Standard nein)
- Angelegt am (Zeitstempel mit Zeitzone, automatisch). Daraus folgt der Anlegetag in Europe/Berlin für die Wochenreihe
  und die Reihenfolge der Liste (bei gleichem Zeitpunkt nach ID).
- Geändert am (Zeitstempel mit Zeitzone, automatisch über set_updated_at)

Index: Besitzer + Angelegt am (Liste des Nutzers in Reihenfolge).
Obergrenze: höchstens 20 je Besitzer, von der Datenbank erzwungen (Trigger, siehe EC-4).
Zugriff: angemeldeter Nutzer liest, legt an, ändert und löscht nur eigene Gewohnheiten. Der Besitzer lässt sich nicht ändern.
Anonym: kein Zugriff.
Aufbewahrt: bis der Nutzer die Gewohnheit oder sein Konto löscht.
```

### Erledigung (`habit_completions`) – neu
```
Jede Erledigung hat:
- Gewohnheit (UUID, Pflicht) → habits. Wird die Gewohnheit gelöscht, wird die Erledigung mitgelöscht.
- Besitzer (UUID, Pflicht), Standardwert = angemeldete Nutzer-ID. Gewohnheit und Besitzer zusammen verweisen auf
  dieselbe Zeile in habits (zusammengesetzter Verweis), damit eine Erledigung nie an einer fremden Gewohnheit hängen kann.
- Tag (Datum, Pflicht), Standardwert = heute in Europe/Berlin
- Angelegt am (Zeitstempel mit Zeitzone, automatisch)

Primärschlüssel: Gewohnheit + Tag → höchstens eine Erledigung pro Gewohnheit und Tag (EC-1).
Zugriff:
- Lesen: nur eigene (Besitzer = angemeldeter Nutzer).
- Anlegen: nur eigene, nur für eine eigene Gewohnheit und nur mit Tag = heute in Europe/Berlin
  (Nachtragen ist ausgeschlossen, auch direkt über die Schnittstelle).
- Löschen: nur eigene und nur die von heute (Zurücknehmen gilt nur für heute).
- Ändern: nicht erlaubt (keine Regel).
Anonym: kein Zugriff.
Aufbewahrt: bis die Gewohnheit oder das Konto gelöscht wird.
```

Streak, Wochenreihe und „x von y noch offen“ werden **nicht gespeichert**, sondern bei jedem Aufruf aus den Erledigungstagen berechnet (`docs/data-model.md`).

## Behaviors & Access

```
Lesen (Server-Seite, ohne Action):
- listHabitsWithCompletions – alle eigenen Gewohnheiten (nach Anlegezeit, dann ID) mit allen ihren Erledigungstagen.
    RLS liefert nur eigene Zeilen; die Abfrage filtert zusätzlich nach dem Nutzer.

Server Actions (alle: nur angemeldet, Eingabe wird auf dem Server erneut geprüft, danach Neuaufbau von „/“):
- gewohnheitAnlegen(Name, Draußen)
    gültig → anlegen → ok, Toast „Gewohnheit angelegt“, erscheint am Ende der Liste (AC-3)
    ungültig → Feldmeldung (AC-4) · 21. Gewohnheit → obergrenze_erreicht (AC-5, EC-4)
- gewohnheitBearbeiten(ID, Name, Draußen)
    ändert nur Name und Draußen der eigenen Gewohnheit; Erledigungen bleiben unberührt (AC-6)
    0 betroffene Zeilen → nicht_gefunden (EC-5)
- gewohnheitLoeschen(ID)
    löscht die eigene Gewohnheit; ihre Erledigungen gehen in derselben Anweisung mit (AC-7)
    0 betroffene Zeilen → nicht_gefunden
- erledigungSetzen(ID, erledigt)
    erledigt = ja → Erledigung für heute anlegen; existiert sie schon, ist das kein Fehler (ok)
    erledigt = nein → Erledigung von heute löschen; existiert sie nicht, ist das kein Fehler (ok)
    Gewohnheit fehlt oder ist fremd → nicht_gefunden (EC-5)
    Der Tag kommt nie vom Browser, ihn setzt die Datenbank (EC-6).

Abgelehnt wird: jede Aktion ohne gültige Sitzung, jede Aktion auf fremde Gewohnheiten oder Erledigungen,
jede Erledigung für einen anderen Tag als heute (Europe/Berlin), jede 21. Gewohnheit, jeder ungültige Name.
```

## Dependencies

Keine neuen Pakete. Genutzt werden die vorhandenen:
- `@supabase/ssr`, `@supabase/supabase-js`: Datenbankzugriff mit der Sitzung des Nutzers
- `zod`, `react-hook-form`, `@hookform/resolvers`: Formularprüfung mit demselben Schema im Browser und auf dem Server
- `sonner`: Toast-Meldungen
- `lucide-react`: Symbole (Sonne für Draußen, Flamme, Menü)

Datums-Rechnung über die eingebaute `Intl`-Zeitzonenunterstützung, keine Datumsbibliothek.

## Settings the user makes

Keine. Die Migration wird wie in PROJ-1 mit `supabase db push` auf das eine Cloud-Projekt gebracht (Strategie `single`).

## Technical Decisions

| Entscheidung | Begründung | Erwogene Alternative | Kompromiss | Datum |
| --- | --- | --- | --- | --- |
| Lesen in der Server-Seite, Ändern per Server Actions | Gleiches Muster wie PROJ-1 (Stack-Anleitung: Server Components lesen direkt, Mutationen über Actions). Keine eigene API, jede Prüfung an einer Stelle. | Supabase direkt aus dem Browser | Jede Änderung geht über den App-Server. Bei der Nutzerzahl unerheblich. | 2026-12-20 |
| Streak und Woche als reine Rechenregel (`habits.rules.ts`), auf Server und im Browser | Testbar mit festen Zeitpunkten. Dieselbe Regel liefert die Anzeige sofort beim Klick (AC-8), ohne zweite Implementierung. | Berechnung in der Datenbank (View/Funktion) | Der Browser bekommt alle Erledigungstage. Bei ≤ 20 Gewohnheiten und kleinen Datenmengen trivial. | 2026-12-20 |
| Alle Erledigungstage laden, nicht nur die aktuelle Woche | Die Streak kann beliebig weit zurückreichen. Bei unter 20 Nutzern und wenigen Gewohnheiten sind das höchstens einige tausend Zeilen. | nur die letzten N Tage laden | Wächst mit der Nutzungsdauer. **Neu bewerten**, falls die App veröffentlicht wird (z. B. Berechnung in der Datenbank). | 2026-12-20 |
| Tag immer in Europe/Berlin; den Tag einer Erledigung setzt die Datenbank | Produktentscheidung (feste Zeitzone). Der Tag kommt nicht vom Browser: kein Nachtragen über manipulierte Anfragen, und ein Haken nach Mitternacht zählt für den neuen Tag (EC-6). | Tag im Browser bestimmen und mitsenden | Browser-Regel und Datenbank müssen dieselbe Zeitzone nutzen. Beide verwenden die IANA-Zone „Europe/Berlin“, die Regel-Tests decken die Zeitumstellung ab. | 2026-12-20 |
| Eine Erledigung pro Gewohnheit und Tag über den Primärschlüssel | **Garantie für EC-1:** die Datenbank lehnt eine zweite Zeile ab. Kein Zählen in der App nötig. | Prüfen vor dem Einfügen in der App | – | 2026-12-20 |
| Abhaken sendet den Zielzustand („erledigt ja/nein“), nicht „umschalten“ | **Garantie für EC-1:** wiederholte Anfragen sind unschädlich. Next.js arbeitet Server Actions pro Tab nacheinander ab (Next.js-Doku „Sequential dispatch“), daher bestimmt der letzte Klick den Endzustand. | Umschalten auf dem Server | Zwischen zwei Tabs gewinnt die zuletzt ankommende Anfrage. Das deckt die Spec („nach dem nächsten Laden“). | 2026-12-20 |
| Obergrenze 20 per Datenbank-Trigger mit Sperre auf das Profil des Nutzers | **Garantie für EC-4:** zwei gleichzeitige Anlagen werden nacheinander gezählt, die 21. wird abgelehnt, auch bei direkten Aufrufen. Das Profil existiert für jedes Konto (PROJ-1, AC-6) und eignet sich als Sperrobjekt pro Nutzer. | nur in der Server Action zählen | Logik in der Datenbank. Die App übersetzt die Ablehnung in „Maximal 20 Gewohnheiten“. | 2026-12-20 |
| Erledigung trägt den Besitzer mit, zusammengesetzter Verweis auf (Gewohnheit, Besitzer) | RLS bleibt eine einfache Prüfung „Besitzer = angemeldeter Nutzer“ (schnell, best practice), und die Datenbank garantiert, dass Besitzer der Erledigung = Besitzer der Gewohnheit (AC-11). | RLS mit Unterabfrage auf `habits` | eine zusätzliche Spalte und ein eindeutiger Index auf `habits (id, user_id)` | 2026-12-20 |
| Anlegen und Löschen von Erledigungen per RLS auf „heute“ beschränkt | Setzt die Produktentscheidung „kein Nachtragen“ auch gegen direkte Aufrufe durch. Vergangene Tage bleiben unveränderlich. | nur in der App prüfen | Wer nach Mitternacht auf einer noch „gestrigen“ Seite klickt, wirkt immer auf den neuen Tag. Die Seite baut sich danach mit dem neuen Tag neu auf (EC-6). | 2026-12-20 |
| Besitzer per Standardwert in der Datenbank, nicht von der App gesetzt | Der Browser oder die Action kann keine fremde Nutzer-ID unterschieben, RLS prüft zusätzlich. | Nutzer-ID in der Action mitgeben | – | 2026-12-20 |
| Sofortige Anzeige mit `useOptimistic`, Rücksprung bei Fehler | Erfüllt AC-8 (sofort) und EC-2 (zurückspringen) mit Bordmitteln von React, ohne Zustandsbibliothek. | auf die Serverantwort warten | kurzes „Zurückspringen“, wenn das Speichern scheitert, gewollt laut EC-2 | 2026-12-20 |
| Kopfzeile in `src/app/(app)/_components/app-header.tsx` | Sie setzt Rahmen und Auth-Feature zusammen. Geteilte Module unter `src/components/` dürfen laut Strukturprüfung keine Features importieren, Routing-Dateien schon. Der Unterstrich hält den Ordner aus dem Routing heraus. | `src/components/app-header.tsx` | Die Kopfzeile ist nur innerhalb von `(app)` nutzbar, und genau dort wird sie gebraucht. | 2026-12-20 |
| Chip mit Text „Draußen“ und Sonnen-Symbol | Die Spec nennt das Kennzeichen „Draußen“. Das Design-System spricht von einem Chip „Outdoor“, gemeint ist dasselbe. Ein deutscher Begriff durchgehend. | „Outdoor“ wie im Design-System | Abweichung vom Wort im Design-System, nicht vom Aussehen | 2026-12-20 |

## Open Questions

- [ ] keine

## Notizen aus `/build`

- **Gebaut ohne Sub-Agenten:** Die `[P]`-Aufgaben liefen nacheinander in einem Kontext, wie bei PROJ-1. Ebenen, Dateigrenzen und Prüfungen sind dieselben wie geplant.
- **Typ `Habit` liegt in `habits.rules.ts`** statt in `habits.data.ts`. So importieren Browser-Komponenten nichts aus dem `server-only`-Modul, auch keinen Typ. Die Data-Schicht nutzt denselben Typ.
- **Ladezustand `src/app/(app)/loading.tsx`** gilt für alle geschützten Seiten, also auch kurz für die Einstellungen. Er zeigt deshalb nur einen neutralen Seitenkopf und eine Karte mit Platzhalterzeilen.
- **Kopfzeile mobil:** Unter 640 px zeigt der Link „Einstellungen“ nur das Symbol. Der Name bleibt für Screenreader erhalten. „Abmelden“ zeigt immer den Text.
- **Formular im Dialog:** Das Formular steckt in einer inneren Komponente, die bei jedem Öffnen neu startet. Ein Zurücksetzen per Effect entfällt damit.
- **Ablehnungs-Code der Obergrenze:** Der Trigger meldet SQLSTATE `HT001`, die Data-Schicht übersetzt ihn in `obergrenze_erreicht`.

## Notizen aus `/build` – Fehlerbehebung BUG-1, BUG-2

- **Sitzungsprüfung mit drei Zuständen (BUG-2, berührt PROJ-1, vom Nutzer freigegeben):** `getCurrentUser()` wurde durch `getSessionState()` ersetzt (`auth.data.ts`). Ergebnis ist „angemeldet“, „abgemeldet“ oder „nicht erreichbar“. „Nicht erreichbar“ heißt: supabase-js meldet `AuthRetryableFetchError` (Netzfehler oder 5xx), oder der Aufruf wirft. Auch dann gibt es keinen Nutzer, der Zugriff bleibt also gesperrt.
  - **Torwache** (`src/proxy.ts` mit `lib/supabase/proxy.ts`): Bei einem Ausfall leitet sie nicht mehr zur Anmeldung um. Das geschützte Layout entscheidet.
  - **Layout `(app)`:** Zeigt bei einem Ausfall die Kopfzeile und den Hinweis „Der Dienst ist gerade nicht erreichbar“ mit „Erneut versuchen“, aber keinen geschützten Inhalt (`_components/service-unavailable.tsx`).
  - **Gewohnheits-Actions:** Melden bei einem Ausfall `dienst_nicht_erreichbar`, ohne umzuleiten und ohne etwas zu ändern.
  - **`kontoLoeschen`:** Meldet bei einem Ausfall „Dein Konto konnte nicht gelöscht werden …“, und der Nutzer bleibt angemeldet.
- **Abgebrochene Verbindung beim Aufruf einer Action (BUG-1):** Alle 4 Aufrufe aus dem Browser fangen jetzt einen Fehler beim Aufruf selbst ab: Abhaken, Formular, Löschen und Konto löschen. Ein Ladezustand bleibt nicht mehr hängen, und es erscheint die Meldung „Konnte nicht gespeichert werden …“ (beim Konto die Meldung zur Löschung). `unstable_rethrow` am Anfang jedes `catch` lässt Weiterleitungen von Next.js durch, z. B. nach erfolgreicher Kontolöschung.
