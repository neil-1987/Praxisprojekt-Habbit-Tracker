# PROJ-3: Gewohnheiten

<!-- This file (spec.md) is the stable CONTRACT — it defines WHAT, not HOW.
     Owner: /write-spec (creates), /refine (updates). During /build this file is READ-ONLY.
     Technical design lives in design.md, QA results in qa-report.md.
     No status or date fields here: the feature's status lives ONLY in features/INDEX.md,
     and git records when this file changed. -->

## Abhängigkeiten
- Benötigt: PROJ-1 (Registrierung & Login) für angemeldete Nutzer, den geschützten Bereich und den Abmelden-Knopf.
- PROJ-2 (Wetter-Integration) baut auf diesem Feature auf: Es nutzt das Kennzeichen „Draußen“ und setzt die Wetterkarte auf das Dashboard.
- Besitzt den App-Rahmen (Kopfzeile, Dashboard) laut `docs/app-shell.md`.

## User Stories
- Als Nutzer möchte ich tägliche Gewohnheiten mit einem Namen anlegen und als „Draußen“ kennzeichnen, damit ich festhalte, was ich mir vorgenommen habe.
- Als Nutzer möchte ich auf einen Blick sehen, was heute noch offen ist, und es mit einem Klick abhaken, damit das tägliche Abhaken keine Mühe macht.
- Als Nutzer möchte ich pro Gewohnheit meine Streak sehen, damit ich motiviert bleibe, sie nicht abreißen zu lassen.
- Als Nutzer möchte ich sehen, an welchen Tagen dieser Woche ich eine Gewohnheit erledigt habe, damit ich meinen Fortschritt erkenne.
- Als Nutzer möchte ich Gewohnheiten umbenennen und löschen, damit meine Liste zu meinem Alltag passt.
- Als Nutzer möchte ich sicher sein, dass niemand sonst meine Gewohnheiten sieht, damit sie privat bleiben.

## Nicht enthalten
- Vergangene Tage nachtragen oder korrigieren (PRD, Nicht-Ziel). Abgehakt wird nur heute.
- Wochenrhythmen wie „3× pro Woche“ und andere Rhythmen als täglich (PRD, Nicht-Ziel)
- Statistiken über die aktuelle Kalenderwoche hinaus, längste Streak, Verlauf
- Beschreibung, Symbol, Farbe oder Uhrzeit einer Gewohnheit
- Eigene Reihenfolge per Drag & Drop. Die Reihenfolge ist die des Anlegens.
- Gewohnheiten archivieren oder pausieren
- Rückgängig nach dem Löschen
- Erinnerungen und Push-Benachrichtigungen (PRD, Nicht-Ziel)
- Wetterkarte und Wetterhinweis für Outdoor-Gewohnheiten (PROJ-2)
- Wohnort in den Einstellungen (PROJ-2)

## Akzeptanzkriterien

### Dashboard und Liste
- [ ] **AC-1** — Angenommen ein Nutzer ist angemeldet, wenn er das Dashboard öffnet, dann sieht er die Kopfzeile (Logo „Habit-Tracker“ zum Dashboard, rechts „Einstellungen“ und „Abmelden“, auf allen geschützten Seiten), den Seitenkopf „Heute“ mit dem Datum und „x von y noch offen“ (bzw. „Alles erledigt“) sowie alle seine Gewohnheiten in der Reihenfolge des Anlegens, jede mit Kästchen, Name, einem Symbol bei „Draußen“, Streak und Wochenreihe.
- [ ] **AC-2** — Angenommen ein Nutzer hat noch keine Gewohnheit, wenn er das Dashboard öffnet, dann sieht er statt der Liste ein Symbol, den Satz „Du hast noch keine Gewohnheiten. Leg deine erste an!“ und den Button „Erste Gewohnheit anlegen“.

### Anlegen, bearbeiten, löschen
- [ ] **AC-3** — Angenommen ein Nutzer hat weniger als 20 Gewohnheiten, wenn er über „Neue Gewohnheit“ im Dialog einen Namen mit 1 bis 50 Zeichen eingibt, optional „Draußen“ einschaltet und speichert, dann erscheint die Gewohnheit am Ende der Liste, für heute offen und mit Streak 0.
- [ ] **AC-4** — Angenommen der Dialog zum Anlegen oder Bearbeiten ist offen, wenn der Name leer ist, nur aus Leerzeichen besteht oder länger als 50 Zeichen ist, dann erscheint am Namensfeld eine verständliche Meldung, und nichts wird gespeichert.
- [ ] **AC-5** — Angenommen ein Nutzer hat bereits 20 Gewohnheiten, wenn er das Dashboard sieht, dann ist „Neue Gewohnheit“ deaktiviert und der Hinweis „Maximal 20 Gewohnheiten“ ist sichtbar.
- [ ] **AC-6** — Angenommen eine Gewohnheit existiert, wenn der Nutzer über ihr Menü „Bearbeiten“ wählt und Name oder „Draußen“ ändert, dann wird die Änderung gespeichert und angezeigt, und Streak, Wochenreihe und bisherige Erledigungen bleiben erhalten.
- [ ] **AC-7** — Angenommen eine Gewohnheit existiert, wenn der Nutzer über ihr Menü „Löschen“ wählt, dann fragt ein Dialog „‚[Name]‘ und alle Erledigungen werden endgültig gelöscht.“ mit „Abbrechen“ und „Löschen“. Erst nach „Löschen“ verschwinden die Gewohnheit und ihre Erledigungen endgültig, und die Meldung „Gewohnheit gelöscht“ erscheint. „Abbrechen“ löscht nichts.

### Abhaken, Streak und Woche
- [ ] **AC-8** — Angenommen eine Gewohnheit ist heute offen, wenn der Nutzer ihr Kästchen anklickt, dann ist sie für heute erledigt, und Kästchen, Streak, das heutige Wochenfeld und „x von y noch offen“ aktualisieren sich sofort ohne Neuladen. Die Gewohnheit bleibt an ihrem Platz. Ein erneuter Klick nimmt die Erledigung für heute ohne Nachfrage zurück, und alles springt auf den vorherigen Stand.
- [ ] **AC-9** — Angenommen ein Tag beginnt um Mitternacht deutscher Zeit (Europe/Berlin), wenn die Streak angezeigt wird, dann ist sie die Zahl der Tage in Folge mit Erledigung bis heute. Ist heute noch offen, zählt sie bis gestern weiter und ist erst 0, wenn ein ganzer Tag ohne Erledigung vergangen ist. Beispiel: Mo, Di und Mi erledigt, Do offen → am Do Streak 3, nach dem Abhaken 4. Bleibt Do offen, steht am Fr 0.
- [ ] **AC-10** — Angenommen eine Gewohnheit wird angezeigt, wenn der Nutzer ihre Wochenreihe ansieht, dann zeigt sie die aktuelle Kalenderwoche Mo bis So mit den Zuständen „erledigt“ (gefüllt), „verpasst“ (leer, vergangener Tag), „heute“ (hervorgehoben) und „ohne Wertung“ (ausgegraut: zukünftige Tage und Tage vor dem Anlegen), dazu „x/7 diese Woche“. Vergangene Tage lassen sich nicht anklicken.

### Datenzugriff (Row Level Security)
- [ ] **AC-11** — *(Datenschutz und Sicherheit, Art. 32 DSGVO, SEC-03)* Angenommen zwei Nutzer A und B haben je Gewohnheiten mit Erledigungen, wenn A die Gewohnheiten oder Erledigungen von B lesen, anlegen, ändern, abhaken oder löschen will, auch direkt über die Supabase-Schnittstelle mit As Sitzung, dann bekommt A keine Daten von B, und nichts wird verändert. Ein nicht angemeldeter Aufruf bekommt gar keine Daten.

## Grenzfälle
- **EC-1** — Angenommen der Nutzer klickt ein Kästchen schnell mehrfach oder hakt dieselbe Gewohnheit in zwei Tabs gleichzeitig ab, wenn die Anfragen ankommen, dann gibt es höchstens eine Erledigung pro Gewohnheit und Tag, und nach dem nächsten Laden entspricht die Anzeige dem zuletzt gesendeten Klick.
- **EC-2** — Angenommen das Speichern eines Hakens schlägt fehl (keine Verbindung, Supabase nicht erreichbar), wenn die Antwort ausbleibt oder ein Fehler kommt, dann springt das Kästchen samt Streak und Zähler auf den vorherigen Stand zurück, und die Meldung „Konnte nicht gespeichert werden, bitte erneut versuchen“ erscheint.
- **EC-3** — Angenommen die Gewohnheiten lassen sich beim Öffnen des Dashboards nicht laden, wenn der Fehler auftritt, dann zeigt die Liste eine Hinweisbox mit „Erneut versuchen“, und Kopfzeile und Seitenkopf bleiben nutzbar.
- **EC-4** — Angenommen ein Nutzer hat 19 Gewohnheiten und legt in zwei Tabs gleichzeitig je eine neue an, wenn beide speichern, dann wird nur eine angelegt, und der andere Tab sieht „Maximal 20 Gewohnheiten“. Es entstehen nie mehr als 20.
- **EC-5** — Angenommen eine Gewohnheit wurde in einem anderen Tab gelöscht, wenn der Nutzer sie abhakt oder bearbeitet, dann wird nichts angelegt, er sieht „Diese Gewohnheit gibt es nicht mehr“, und die Liste wird aktualisiert.
- **EC-6** — Angenommen das Dashboard ist über Mitternacht (deutsche Zeit) geöffnet, wenn der Nutzer danach abhakt oder die Seite neu lädt, dann zählt der Haken für den neuen Tag, und die Anzeige zeigt den neuen Tag, nicht den gestrigen.
- **EC-7** — Angenommen eine Gewohnheit wurde mitten in der Woche angelegt, wenn die Wochenreihe angezeigt wird, dann sind die Tage vor dem Anlegen ausgegraut und zählen nicht als verpasst. Eine Streak, die in der Vorwoche begonnen hat, zählt über die Wochengrenze hinweg weiter.
- **EC-8** — Angenommen ein Nutzer gibt einen Namen mit Leerzeichen am Rand ein („ Lesen “) oder einen Namen, den es schon gibt, wenn er speichert, dann werden die Leerzeichen entfernt, und der doppelte Name ist erlaubt.

## Technische Anforderungen
- Sicherheit: SEC-03 (Zugriff auf Datenebene: AC-11, EC-5)
- Zeitliche Abläufe: begrenzte Ressource „eine Erledigung pro Tag“ (EC-1), Obergrenze 20 Gewohnheiten (EC-4), Tageswechsel (EC-6)
- Nutzbarkeit: Das PRD-Erfolgskriterium „von der Registrierung zur ersten abgehakten Gewohnheit in unter zwei Minuten“ wird über den Weg AC-2 → AC-3 → AC-8 erreicht und bei `/qa` einmal von Hand gemessen.
- Datenschutz: Verarbeitung und Rechtsgrundlage in `docs/privacy.md` (Zweck „Gewohnheiten führen“)

## Offene Fragen
- [ ] Vor einer Veröffentlichung: Braucht es bei Gewohnheitsnamen mit Gesundheitsbezug eine ausdrückliche Einwilligung (Art. 9 DSGVO) oder einen Hinweis im Anlegedialog? Die Frage steht für einen Anwalt in `docs/privacy.md`. Für dieses unveröffentlichte Praxisprojekt wird sie nicht umgesetzt.

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Gewohnheit = Name (1–50 Zeichen) + „Draußen“, sonst nichts | hält das Anlegen in Sekunden, PROJ-2 braucht nur das Outdoor-Kennzeichen, kein Notizfeld heißt weniger sensible Freitexte | 2026-12-20 |
| Höchstens 20 Gewohnheiten pro Nutzer, doppelte Namen erlaubt | Übersicht auf einem Bildschirm. Doppelte Namen schaden niemandem. | 2026-12-20 |
| Tagesgrenze Mitternacht Europe/Berlin für alle | Zielgruppe in Deutschland, eine feste Zeitzone vermeidet Abweichungen zwischen Server und Browser | 2026-12-20 |
| Streak reißt erst nach einem ganzen Tag ohne Erledigung | morgens soll nicht „0“ stehen, nur weil noch nicht abgehakt wurde. Das motiviert, statt zu bestrafen. | 2026-12-20 |
| Wochenübersicht = aktuelle Kalenderwoche Mo–So, nur Anzeige | PRD schließt Statistiken darüber hinaus und das Nachtragen aus | 2026-12-20 |
| Abhaken mit einem Klick, Zurücknehmen ohne Nachfrage | Fehlklicks passieren, an der heutigen Erledigung hängt nichts Unumkehrbares | 2026-12-20 |
| Erledigte Gewohnheiten bleiben an ihrem Platz | die Liste springt beim Abhaken nicht, das Kästchen bleibt unter dem Finger | 2026-12-20 |
| Anlegen und Bearbeiten im Dialog auf dem Dashboard, keine eigene Verwaltungsseite | ein Bildschirm für alles, kürzester Weg zur ersten Gewohnheit (Ziel unter zwei Minuten) | 2026-12-20 |
| Löschen endgültig mit Bestätigungsdialog, kein Archiv und kein Rückgängig | einfach und eindeutig. Der Dialog sagt klar, dass die Erledigungen mitgehen. | 2026-12-20 |
| Höchstens 12 Akzeptanzkriterien, Details als Grenzfälle | Vorgabe des Nutzers: die Spec bleibt überschaubar | 2026-12-20 |
| Gesundheitsbezug in Namen (Art. 9) für das Praxisprojekt nicht umgesetzt | keine Veröffentlichung, keine echten Nutzer. Als offene Frage für eine Veröffentlichung festgehalten. | 2026-12-20 |
