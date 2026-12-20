# PROJ-3 Aufgaben

> Erzeugt von `/tasks` aus `spec.md` + `design.md`. Der geordnete, nachvollziehbare Bauplan: die Brücke zwischen Vertrag (WAS) und Bau (WIE).
> `[P]` = parallelisierbar: Die Dateien der Aufgabe überschneiden sich mit keiner anderen `[P]`-Aufgabe derselben Ebene, `/build` kann sie an einen eigenen Subagenten geben.
> Ebenen laufen **nacheinander** (jede ist eine Schranke). Aufgaben **innerhalb** einer Ebene laufen parallel, wo `[P]` steht. Jede Aufgabe nennt die AC-IDs aus `spec.md`, die sie erfüllt: die Kette AC → Aufgabe → Test.
> `[user]` = eine Einstellung oder Handlung, die nur der Nutzer machen kann: `where:` statt `files:`, nie `[P]`, wird vom Nutzer abgehakt. `/build` übergibt sie nur.
> Owner: `/tasks` legt diese Datei an, `/build` hakt ab, außer bei `[user]`-Aufgaben.
> Kein Statusfeld hier. Der Status steht nur in `features/INDEX.md`.

## Ebene 1 — Datenbank und Grundlagen

- [x] T1 [P]  Migration `habits` + `habit_completions`: Besitzer per Standardwert, Name 1–50 ohne Rand-Leerzeichen, Primärschlüssel Gewohnheit + Tag, zusammengesetzter Verweis (Gewohnheit, Besitzer), Tag = heute in Europe/Berlin, RLS nur Besitzer (Erledigung anlegen/löschen nur für heute), Index Besitzer + Angelegt am, Trigger `enforce_habit_limit` (Sperre auf das Profil, höchstens 20), `set_updated_at` wiederverwenden  · files: supabase/migrations/20261221000001_habits.sql  · → AC-3, AC-5, AC-7, AC-8, AC-11, EC-1, EC-4, EC-6
- [x] T2 [P]  Prüfregeln: Name getrimmt 1–50 mit deutschen Meldungen, Draußen, UUIDs, Zielzustand „erledigt“, samt Tests  · files: src/features/habits/habits.schema.ts, src/features/habits/habits.schema.test.ts  · → AC-3, AC-4, EC-8
- [x] T3 [P]  Rechenregeln (Zeit als Eingabe): heute in Europe/Berlin, Streak, Wochenreihe Mo–So mit Zuständen und „x/7“, „x von y noch offen“, Ergebnis-Codes mit deutschen Meldungen, samt Tests (Tageswechsel, Wochengrenze, Zeitumstellung, Anlegen mitten in der Woche)  · files: src/features/habits/habits.rules.ts, src/features/habits/habits.rules.test.ts  · → AC-1, AC-9, AC-10, EC-6, EC-7
- [x] T4 [P]  Kopfzeile des App-Rahmens (Logo → „/“, „Einstellungen“, Abmelden-Knopf aus PROJ-1) im geschützten Layout  · files: src/app/(app)/_components/app-header.tsx, src/app/(app)/layout.tsx  · → AC-1
- [ ] T5 [user]  Migration in die Supabase-Datenbank übertragen (erst nach T1, fragt nach dem Datenbank-Passwort)  · where: Terminal im Projektordner → `npx supabase db push --remote`  · → AC-3, AC-5, AC-7, AC-8, AC-11, EC-1, EC-4, EC-6

## Ebene 2 — Datenzugriff

- [x] T6  Datenzugriff (`server-only`): Liste mit Erledigungstagen laden, anlegen, bearbeiten, löschen, Erledigung setzen (Zielzustand, idempotent), Datenbank-Fehler → `obergrenze_erreicht` / `nicht_gefunden` / `dienst_nicht_erreichbar`, samt Tests  · files: src/features/habits/habits.data.ts, src/features/habits/habits.data.test.ts  · → AC-1, AC-3, AC-6, AC-7, AC-11, EC-2, EC-3, EC-4, EC-5

## Ebene 3 — Server Actions

- [ ] T7  Server Actions `gewohnheitAnlegen`, `gewohnheitBearbeiten`, `gewohnheitLoeschen`, `erledigungSetzen` (Schema erneut prüfen, Nutzer prüfen sonst Umleitung, Neuaufbau von „/“), samt Tests  · files: src/features/habits/habits.actions.ts, src/features/habits/habits.actions.test.ts  · → AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, EC-1, EC-2, EC-4, EC-5, EC-6

## Ebene 4 — Bausteine der Oberfläche

- [ ] T8 [P]  Wochenreihe: 7 Punkte Mo–So mit Zuständen, Bedienhilfe-Texte, „x/7 diese Woche“, nicht anklickbar  · files: src/features/habits/components/week-row.tsx  · → AC-10, EC-7
- [ ] T9 [P]  Dialog Anlegen/Bearbeiten: Name mit Zähler und Feldmeldung, Schalter „Draußen“, Formular-Meldungen (Obergrenze, gibt es nicht mehr, Dienst nicht erreichbar), Toasts  · files: src/features/habits/components/habit-form-dialog.tsx  · → AC-3, AC-4, AC-6, EC-4, EC-5, EC-8
- [ ] T10 [P]  Dialog Löschen bestätigen mit Name, „Abbrechen“ / „Löschen“, Toast „Gewohnheit gelöscht“  · files: src/features/habits/components/delete-habit-dialog.tsx  · → AC-7, EC-5
- [ ] T11 [P]  Leerzustand („Erste Gewohnheit anlegen“) und Fehlerzustand (Alert + „Erneut versuchen“)  · files: src/features/habits/components/habits-empty.tsx, src/features/habits/components/habits-error.tsx  · → AC-2, EC-3

## Ebene 5 — Dashboard zusammensetzen

- [ ] T12  Liste mit sofortiger Anzeige (`useOptimistic`, Rücksprung bei Fehler), Gewohnheitszeile mit Checkbox, Chip „Draußen“, Streak, Wochenreihe und Menü, Seitenkopf mit Datum, Live-Zähler und Grenze 20, Dashboard-Seite (ersetzt den Platzhalter) und Ladezustand  · files: src/features/habits/components/habit-list.tsx, src/features/habits/components/habit-row.tsx, src/features/habits/components/dashboard-header.tsx, src/app/(app)/page.tsx, src/app/(app)/loading.tsx  · → AC-1, AC-2, AC-5, AC-8, EC-1, EC-2, EC-3, EC-5

## Parallelisierung

- **Ebenen sind Schranken.** Eine Ebene startet erst, wenn die vorige vollständig integriert und gegen ihre AC-IDs geprüft ist: Grundlagen (E1) → Datenzugriff (E2) → Actions (E3) → Bausteine (E4) → Dashboard (E5).
- **`[P]` verlangt getrennte Dateien.** Keine zwei `[P]`-Aufgaben einer Ebene nennen denselben Pfad.
- **Seitenkopf in T12:** Der Zähler „x von y noch offen“ hängt am selben sofortigen Zustand wie die Liste (AC-8), deshalb gehören beide in eine Aufgabe.
- **`[user]`-Aufgaben werden nie gebaut.** T5 kommt, sobald T1 geschrieben ist. Das Kästchen bleibt offen, bis der Nutzer es abhakt.
- **Abdeckung:** AC-1 bis AC-11 und EC-1 bis EC-8 hängen jeweils an mindestens einer Aufgabe. AC-11 (fremde Zugriffe) und EC-4 (gleichzeitiges Anlegen) werden in `/qa` direkt gegen die Datenbank nachgewiesen. Das PRD-Ziel „unter zwei Minuten“ misst `/qa` einmal von Hand.
