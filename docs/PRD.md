# Produktbeschreibung (PRD) – Habit-Tracker

## Vision
Habit-Tracker ist eine kleine Web-App, in der Nutzer ihre täglichen Gewohnheiten anlegen, abhaken und ihren Fortschritt als Streak und Wochenübersicht verfolgen. Viele Menschen geben gute Vorsätze auf, weil sie den Überblick verlieren und keinen Fortschritt sehen. Die App zeigt auf einen Blick, was heute noch offen ist, und motiviert über die Streak, dranzubleiben. Ein Wetterhinweis für Outdoor-Gewohnheiten hilft beim realistischen Planen, damit eine Gewohnheit nicht abreißt, nur weil das Wetter nicht mitspielt.

## Zielgruppe
Einzelpersonen, die privat ein paar tägliche Gewohnheiten aufbauen wollen, etwa Sport, Lesen oder Spazierengehen.
- **Bedürfnis:** schnell sehen, was heute offen ist, und mit einem Klick abhaken
- **Schmerzpunkt:** fehlender sichtbarer Fortschritt, deshalb geht die Motivation verloren
- **Schmerzpunkt:** Outdoor-Vorhaben scheitern am Wetter, und dann reißt die Gewohnheit ganz ab

## Kernfunktionen (Roadmap)
Die erste Version muss drei Dinge können: Nutzer registrieren sich und melden sich an, und nur Angemeldete sehen ihre eigenen Daten. Sie verwalten tägliche Gewohnheiten, haken sie ab und sehen Streak und Wochenübersicht. Das Dashboard zeigt das Wetter am Wohnort und gibt bei Regen oder Frost einen Hinweis zu offenen Outdoor-Gewohnheiten. Wochenrhythmen, das Nachtragen vergangener Tage und das Zurücksetzen des Passworts kommen später. Die Feature-Übersicht steht in `features/INDEX.md`.

## Erfolgskriterien
- Alle drei Features haben Spezifikation, Design, Aufgabenliste und Prüfbericht und stehen in `features/INDEX.md` auf **Approved**.
- Der Prüfbericht belegt, dass Row Level Security greift: Ein Nutzer kann keine fremden Gewohnheiten lesen oder ändern.
- Ein neuer Nutzer kommt in unter zwei Minuten von der Registrierung zu seiner ersten abgehakten Gewohnheit.

## Rahmenbedingungen
- **Zeit:** 3 Tage (Abgabe 2026-12-23), eine Person, Budget 0 €
- **Technik:** Next.js 16 (App Router), TypeScript, Tailwind CSS, shadcn/ui
- **Backend:** Supabase Cloud, kostenloser Plan (Datenbank und Login per E-Mail und Passwort). Row Level Security ist Pflicht.
- **Environment strategy: single.** Ein einziges Cloud-Projekt für Entwicklung und Test. Es gibt keine Live-Umgebung.
- **Data region:** eu-central-1 (Frankfurt)
- **Hosting:** kein Deployment. Die App läuft lokal, abgegeben wird das Repository.
- **Wetterdaten:** Open-Meteo (Wetter und Ortssuche), kostenlos und ohne API-Schlüssel
- **Data protection law:** GDPR (EU/DE)
- **Data protection stance:** lean
- **Produkthaftung:** entfällt (nicht geschäftlich angeboten)
- **Prüfstufe:** standard
- **Design system:** siehe `docs/design-system.md`
- **Abgabe:** `features/` mit allen vier Dokumenten pro Feature, `features/INDEX.md` mit korrekten Status-Einträgen, `CLAUDE.md`, `.claude/settings.json` und der gesamte Code

## Betriebsbedingungen und Annahmen
- **Annahme:** weniger als 20 Nutzer (Entwickler, Prüfer, Testpersonen), wenige Gewohnheiten pro Nutzer, sehr kleine Datenmenge. *Neu bewerten, falls* die App doch veröffentlicht wird.
- **Annahme:** Die App braucht eine Internetverbindung. Einen Offline-Modus gibt es nicht.
- **Annahme:** Datenverlust wäre ärgerlich, aber unkritisch, denn es sind nur Testdaten. Backups sind nicht nötig.
- **Bestätigte Grenze:** Supabase pausiert Projekte im kostenlosen Plan nach längerer Inaktivität. *Vor der Abgabe bzw. Vorführung prüfen,* ob das Projekt aktiv ist.
- **Bestätigte Grenze:** Fällt Open-Meteo aus, funktionieren die Gewohnheiten weiter. Nur die Wetterkarte zeigt dann einen Hinweis.

## Nicht-Ziele (diese Version)
- Deployment auf einen Webserver
- Wochenrhythmen („3× pro Woche“), Nachtragen vergangener Tage
- Passwort-Zurücksetzen per E-Mail und Login über Google & Co.
- Erinnerungen und Push-Benachrichtigungen
- Statistiken über die aktuelle Woche hinaus, soziale Funktionen
- Standortermittlung per GPS (der Wohnort wird als Stadt eingegeben)
