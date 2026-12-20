# Design-System – Habit-Tracker

> Vorschlag von `/init`, vom Nutzer am 2026-12-20 freigegeben. `/build` wendet diese Werte bei jedem Feature an.
> Token-Format: `oklch`, wie in `src/app/globals.css` (Tailwind CSS + shadcn/ui).

**Wirkung:** ruhig, klar, freundlich, wie ein heller Himmel. Blau trägt die App, Farbe außerhalb von Blau gibt es nur für Status (erledigt, Hinweis, Fehler).

## Farben

### Hell
| Rolle | shadcn-Token | Wert | Wofür |
|---|---|---|---|
| Hintergrund | `--background` | `oklch(0.985 0.006 240)` | fast weiß mit Blaustich, kein reines Weiß |
| Text | `--foreground` | `oklch(0.22 0.03 255)` | tiefes Marineblau, kein reines Schwarz |
| Karten | `--card` / `--popover` | `oklch(0.995 0.003 240)` | Flächen für Wetter, Gewohnheiten, Woche |
| Gedämpfter Text | `--muted-foreground` | `oklch(0.5 0.03 255)` | Hilfstexte, erledigte Einträge |
| **Primär** | `--primary` | `oklch(0.55 0.17 250)` | Hauptaktionen, Häkchen-Ring, Wochenpunkte |
| Primär Hover | – | `oklch(0.49 0.17 252)` | |
| Primär gedrückt | – | `oklch(0.44 0.16 254)` | |
| Primär zart | – | `oklch(0.95 0.03 240)` | Hover-Hintergrund, ausgewählte Zustände |
| Text auf Primär | `--primary-foreground` | `oklch(0.985 0.006 240)` | |
| Sekundär | `--secondary` / `--muted` | `oklch(0.94 0.025 235)` | zweitrangige Buttons, Chips, mit Marineblau als Text |
| Akzent (Himmel) | `--accent` | `oklch(0.75 0.12 225)` | Wetterkarte, Logo, Streak-Hervorhebung |
| Erledigt | `--success` (neu) | `oklch(0.6 0.12 175)` | gefülltes Häkchen |
| Hinweis Hintergrund | `--warning` (neu) | `oklch(0.96 0.05 85)` | Regen-/Frost-Hinweis |
| Hinweis Text | `--warning-foreground` (neu) | `oklch(0.45 0.1 65)` | |
| Fehler | `--destructive` | `oklch(0.577 0.245 27)` | Löschen, Fehlermeldungen |
| Rahmen | `--border` / `--input` | `oklch(0.9 0.015 245)` | Trennlinien, Kartenränder, Felder |
| Fokusring | `--ring` | = Primär | |

### Dunkel
| Rolle | Wert |
|---|---|
| Hintergrund | `oklch(0.18 0.03 255)` (Nachthimmel-Marine) |
| Text | `oklch(0.96 0.01 240)` |
| Karten | `oklch(0.22 0.035 255)` |
| Gedämpfter Text | `oklch(0.72 0.03 245)` |
| **Primär** | `oklch(0.7 0.14 245)`, Text darauf `oklch(0.18 0.03 255)` |
| Primär Hover | `oklch(0.75 0.13 243)` |
| Primär zart | `oklch(0.3 0.06 250)` |
| Sekundär | `oklch(0.28 0.04 255)` |
| Akzent (Himmel) | `oklch(0.78 0.11 225)` |
| Erledigt | `oklch(0.7 0.12 175)` |
| Hinweis | Hintergrund `oklch(0.32 0.06 70)`, Text `oklch(0.9 0.08 85)` |
| Fehler | `oklch(0.65 0.2 27)` |
| Rahmen | `oklch(0.32 0.04 255)` |

- Der dunkle Modus **folgt der Systemeinstellung**. Einen eigenen Umschalter gibt es nicht.
- Text hat in beiden Modi mindestens **4,5:1** Kontrast zu seinem Hintergrund.
- Die Hauptfarbe nie flächig ohne Abstufung: Für große Flächen gibt es die Variante „Primär zart“.

## Schrift
- **Geist** (bereits über `next/font` eingebunden)
- Größen: 14 px Hilfstext · **16 px Fließtext** · 20 px Kartentitel · 24 px Abschnitt · 30 px Seitentitel
- Stärken: 400 Text · 500 Buttons und Beschriftungen · 600 Überschriften
- Zahlen für Streak und Temperatur in gleicher Breite (`tabular-nums`)

## Ecken, Abstände, Flächen
- **Ein Radius überall: `--radius: 0.75rem`.** Buttons, Felder und Karten nutzen dieselbe Rundung. Ausnahmen sind nur runde Elemente (Häkchen, Wochenpunkte, Chips).
- Abstände im 4-px-Raster. Karten haben 24 px Innenabstand, zwischen Karten liegen 16 px.
- Flächen werden durch **dünne Rahmen** getrennt, Schatten gibt es nur bei Dialogen.

## Bausteine
- **Buttons:** Standardgröße (40 px hoch). Pro Seite genau **ein** primärer Button, alles andere ist sekundär oder `ghost`.
- **Eingabefelder:** 40 px hoch, mit Beschriftung darüber und Fehlermeldung darunter (in Fehlerfarbe).
- **Abhaken:** große runde Checkbox (32 px). Offen ist sie ein Ring in Primär, erledigt ist sie gefüllt in „Erledigt“ mit Häkchen. Der Name wird dann gedämpft und durchgestrichen.
- **Outdoor-Kennzeichen:** kleiner Chip „Outdoor“ in Sekundär neben dem Namen.
- **Wetterhinweis:** kleine Box in Hinweisfarben unter dem Namen der offenen Outdoor-Gewohnheit.
- **Wochenübersicht:** pro Gewohnheit 7 Punkte (Mo–So). Gefüllt in Primär bedeutet erledigt, ein Ring bedeutet verpasst oder offen, blass (30 % Deckkraft) bedeutet Zukunft.
- **Wetterkarte:** zarter Verlauf vom Akzent (Himmel) in die Kartenfarbe, die Temperatur groß (≈ 44 px, 600).
- **Hover und Fokus:** Jedes klickbare Element hat einen sichtbaren Hover-Zustand und einen Fokusring (2 px Primär, 2 px Abstand).
- **Zustände:** Laden mit `Skeleton`. Eine leere Liste zeigt ein Symbol, einen Satz und den primären Button („Erste Gewohnheit anlegen“). Fehler erscheinen als `Alert` mit „Erneut versuchen“.

Vorschau (privat): https://claude.ai/artifact/23nLdmdVUabSuScbmwVBN7
