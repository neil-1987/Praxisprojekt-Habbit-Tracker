# App-Rahmen & Navigation

> Die app-weite Übersicht über **den Rahmen, in dem jedes Feature angezeigt wird**: Navigation, Layout-Bereiche und die Muster, die jede Seite wiederholt.
>
> - Erstellt von `/init` am 2026-12-20 (erster Gesamtentwurf: Bereiche und Layout).
> - Verfeinert von `/architecture`, sobald ein Feature entworfen wird.
> - **Flughöhe:** Struktur, nicht Gestaltung. Farben, Schrift und Komponenten-Stil stehen in `docs/design-system.md`, die Innenseite einer einzelnen Seite im `design.md` ihres Features.

## Besitzendes Feature

Owner: **PROJ-3 (Gewohnheiten)**. PROJ-3 baut den Dashboard-Bildschirm, auf dem der Rahmen sitzt. Änderungen am Rahmen laufen über `/refine PROJ-3`.

PROJ-1 wird zuerst gebaut und legt eine einfache geschützte Startseite mit Abmelden-Knopf als Platzhalter an. Daraus macht PROJ-3 das Dashboard mit der Kopfzeile.

## Bereiche

| Bereich | Was der Nutzer dort tut | Sichtbar für | Besitzendes Feature |
|---------|-------------------------|--------------|---------------------|
| Registrieren / Anmelden | Konto anlegen, einloggen | nur Abgemeldete | PROJ-1 |
| Datenschutz (`/datenschutz`) | Datenschutzhinweis lesen | alle, angemeldet und abgemeldet | PROJ-1 |
| Dashboard (Startseite nach Login) | heute offene Gewohnheiten, abhaken, Streak, Woche, Gewohnheiten verwalten, Wetterkarte | nur Angemeldete | PROJ-3 (Wetterkarte: PROJ-2) |
| Einstellungen | Wohnort festlegen, Konto löschen | nur Angemeldete | PROJ-1 (Seite und „Konto löschen“), PROJ-2 (Wohnort) |

## Layout-Bereiche

- **Seitenleiste:** keine
- **Kopfzeile:** Logo (führt zum Dashboard), rechts „Einstellungen“ und „Abmelden“
- **Inhalt:** mittig, schmale Spalte (ca. 720 px breit)
- **Mobil:** wie Desktop, die Kopfzeile bleibt mit zwei Links. Ein Burger-Menü gibt es nicht.

## Seitenmuster

- **Seitenkopf:** Titel, darunter ein kurzer Untertitel (z. B. Datum und „2 noch offen“), rechts die eine Hauptaktion
- **Laden:** Platzhalter-Balken (`Skeleton`) an der Stelle der Karte, die lädt. Der Rest der Seite ist schon da.
- **Leer:** Symbol, ein Satz, primärer Button
- **Fehler:** Hinweisbox mit „Erneut versuchen“ in der betroffenen Karte. Ein Fehler in einer Karte (z. B. Wetter) lässt die anderen unberührt.
- **Rückmeldung:** kurze Toast-Meldung unten, z. B. „Gewohnheit gelöscht“

## Zustände nach Anmeldung

- **Abgemeldet:** nur Anmelden (`/anmelden`), Registrieren (`/registrieren`) und Datenschutz, ohne Kopfzeile, als zentrierte Karte. Jede andere Adresse leitet zur Anmeldung um.
- **Angemeldet:** Kopfzeile, Dashboard und Einstellungen. Wer die Anmelde- oder Registrierungsseite aufruft, landet auf dem Dashboard.
- **Rollen:** keine

## Rahmen-Komponenten

_Wird von `/architecture` ergänzt, sobald die Dateien feststehen._

| Komponente | Datei | Zweck |
|------------|-------|-------|
| Torwache | `src/proxy.ts` (+ `src/lib/supabase/proxy.ts`) | leitet nach Anmeldestatus um, frischt die Sitzung auf (PROJ-1) |
| Layout öffentlich | `src/app/(auth)/layout.tsx` | zentrierte Karte für Anmelden und Registrieren (PROJ-1) |
| Layout geschützt | `src/app/(app)/layout.tsx` | prüft den Nutzer, Rahmen für alle geschützten Seiten. Die Kopfzeile kommt in PROJ-3 hinzu. |
| Abmelden-Knopf | `src/features/auth/components/logout-button.tsx` | wird von der Kopfzeile in PROJ-3 wiederverwendet (PROJ-1) |
| Kopfzeile | _festgelegt in PROJ-3 `design.md`_ | Logo, Einstellungen, Abmelden |

---

_Dieses Dokument lebt weiter. Wenn `/architecture` ein Feature entwirft, das einen Bereich, eine Layout-Region oder ein neues Seitenmuster hinzufügt, aktualisiert es zuerst diese Übersicht. Verhaltensänderungen am Rahmen laufen über `/refine` auf dem besitzenden Feature._
