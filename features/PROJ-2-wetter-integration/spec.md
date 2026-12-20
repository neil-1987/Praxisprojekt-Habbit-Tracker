# PROJ-2: Wetter-Integration

<!-- This file (spec.md) is the stable CONTRACT — it defines WHAT, not HOW.
     Owner: /write-spec (creates), /refine (updates). During /build this file is READ-ONLY.
     Technical design lives in design.md, QA results in qa-report.md.
     No status or date fields here: the feature's status lives ONLY in features/INDEX.md,
     and git records when this file changed. -->

## Abhängigkeiten
- Benötigt: PROJ-1 (Registrierung & Login) für angemeldete Nutzer, das Profil (`profiles`, ein Eintrag pro Konto), die Seite „Einstellungen“ und die Kontolöschung, die das Profil samt Wohnort mitlöscht.
- Benötigt: PROJ-3 (Gewohnheiten) für das Dashboard, die Gewohnheitsliste und das Kennzeichen „Draußen“.
- Besitzt laut `docs/app-shell.md` den Abschnitt „Wohnort“ in den Einstellungen und die Wetterkarte über der Gewohnheitskarte auf dem Dashboard.
- Externer Dienst: Open-Meteo (Wetter und Ortssuche), kostenlos und ohne API-Schlüssel (PRD).

## User Stories
- Als Nutzer möchte ich meinen Wohnort über eine Ortssuche festlegen und aus mehreren Treffern den richtigen wählen, damit ich das Wetter für den richtigen Ort bekomme.
- Als Nutzer möchte ich auf dem Dashboard das aktuelle Wetter und die Aussicht für heute sehen, damit ich meinen Tag realistisch plane.
- Als Nutzer mit Outdoor-Gewohnheiten möchte ich bei Regen oder Frost einen Hinweis an der offenen Gewohnheit sehen, damit ich rechtzeitig ein Zeitfenster oder eine Alternative finde und die Gewohnheit nicht abreißt.
- Als Nutzer möchte ich meinen Wohnort ändern oder ganz entfernen, damit nur gespeichert ist, was ich gerade brauche.
- Als Nutzer möchte ich, dass meine Gewohnheiten auch dann funktionieren, wenn der Wetterdienst ausfällt, damit ich trotzdem abhaken kann.
- Als Nutzer möchte ich sicher sein, dass niemand sonst meinen Wohnort sieht und der Wetterdienst nicht erfährt, wer ich bin, damit mein Standort privat bleibt.

## Nicht enthalten
- Standortermittlung per GPS oder Browser-Standort (PRD, Nicht-Ziel). Der Wohnort wird als Ort gesucht.
- Mehrere Orte, Orte pro Gewohnheit, ein Reiseort neben dem Wohnort
- Mehrtagesprognose, Stundenverlauf, Unwetterwarnungen
- Hinweise bei anderem Wetter als Regen oder Frost (Hitze, Wind, UV, Nebel)
- Automatisches Nachladen des Wetters bei offenem Tab. Aktualisiert wird beim Aufruf, beim Neuladen und über „Erneut versuchen“.
- Wahl der Einheiten (°F, mm/inch). Es gilt °C.
- Sammelhinweis in der Wetterkarte („2 Outdoor-Gewohnheiten offen“), Hinweise an erledigten Gewohnheiten
- Ortssuche direkt auf dem Dashboard oder schon bei der Registrierung
- Vorschläge schon während des Tippens. Gesucht wird mit „Suchen“ bzw. der Eingabetaste.
- Speichern oder Verlauf von Wetterdaten (Datenmodell: das Wetter wird nicht gespeichert)
- Erinnerungen oder Push-Benachrichtigungen bei schlechtem Wetter (PRD, Nicht-Ziel)

## Akzeptanzkriterien

### Wohnort in den Einstellungen
- [ ] **AC-1** — Angenommen ein Nutzer ist angemeldet, wenn er die Einstellungen öffnet, dann sieht er über dem Abschnitt „Konto“ einen Abschnitt „Wohnort“. Ohne Wohnort enthält er das Suchfeld „Ort suchen“ mit dem Button „Suchen“. Mit Wohnort zeigt er den gespeicherten Ort (z. B. „Frankfurt am Main, Hessen, Deutschland“) mit den Buttons „Ändern“ und „Entfernen“.
- [ ] **AC-2** — Angenommen das Suchfeld ist sichtbar, wenn der Nutzer mindestens 2 Zeichen eingibt und „Suchen“ klickt oder die Eingabetaste drückt, dann sieht er bis zu 5 Treffer der weltweiten Ortssuche, jeder mit Ortsname, Region und Land auf Deutsch, damit sich gleichnamige Orte unterscheiden lassen (z. B. „Frankfurt am Main, Hessen, Deutschland“ und „Frankfurt (Oder), Brandenburg, Deutschland“).
- [ ] **AC-3** — Angenommen Treffer werden angezeigt, wenn der Nutzer einen davon anklickt, dann wird dieser Ort als sein Wohnort gespeichert, die Meldung „Wohnort gespeichert“ erscheint, der Abschnitt zeigt den Ort mit „Ändern“ und „Entfernen“, und das Dashboard zeigt beim nächsten Aufruf das Wetter dieses Orts.
- [ ] **AC-4** — Angenommen ein Wohnort ist gespeichert, wenn der Nutzer „Ändern“ klickt, dann erscheint das Suchfeld mit „Abbrechen“. Ein neu gewählter Treffer ersetzt den bisherigen Wohnort, „Abbrechen“ behält ihn unverändert.
- [ ] **AC-5** — Angenommen ein Wohnort ist gespeichert, wenn der Nutzer „Entfernen“ klickt, dann wird der Wohnort ohne Nachfrage gelöscht, die Meldung „Wohnort entfernt“ erscheint, der Abschnitt zeigt wieder das Suchfeld, und das Dashboard zeigt die Karte „Wohnort festlegen“ (AC-7).

### Wetterkarte auf dem Dashboard
- [ ] **AC-6** — Angenommen ein Nutzer hat einen Wohnort, wenn er das Dashboard öffnet oder neu lädt, dann sieht er über der Gewohnheitskarte die Wetterkarte mit frisch geholten Werten: Ortsname, aktuelle Temperatur in ganzen Grad Celsius (groß), Wettersymbol und Zustand auf Deutsch (z. B. „Leichter Regen“), Tageshöchst- und Tagestiefstwert, Regenwahrscheinlichkeit für heute in Prozent und klein „Stand HH:MM“.
- [ ] **AC-7** — Angenommen ein Nutzer hat keinen Wohnort, wenn er das Dashboard öffnet, dann sieht er an Stelle der Wetterkarte eine schlichte Karte mit dem Satz „Leg deinen Wohnort fest, um das Wetter zu sehen.“ und dem sekundären Link „Wohnort festlegen“ zu den Einstellungen. Die Gewohnheiten funktionieren normal, und es gibt keine Wetterhinweise.
- [ ] **AC-8** — Angenommen ein Nutzer mit Wohnort öffnet das Dashboard und Open-Meteo antwortet langsam, gar nicht oder mit einem Fehler, wenn die Seite lädt, dann sind Kopfzeile, Seitenkopf und Gewohnheiten sofort nutzbar, unabhängig vom Wetter. Die Wetterkarte zeigt einen Platzhalter und spätestens 5 Sekunden nach dem Aufruf die Hinweisbox „Wetter gerade nicht verfügbar“ mit „Erneut versuchen“. Ohne Wetterdaten erscheinen keine Wetterhinweise. (Geprüft bei `/qa`, indem Open-Meteo lokal blockiert bzw. verzögert wird, mit Messung der Zeit bis zur Hinweisbox.)

### Wetterhinweis an Outdoor-Gewohnheiten
- [ ] **AC-9** — Angenommen die Wetterdaten sind geladen und es regnet gerade (Niederschlag, siehe EC-6) oder die Regenwahrscheinlichkeit für heute beträgt mindestens 50 %, wenn das Dashboard angezeigt wird, dann steht unter dem Namen jeder heute offenen Gewohnheit mit „Draußen“ die Hinweisbox „Heute ist Regen angesagt – plane ein Zeitfenster oder eine Alternative.“
- [ ] **AC-10** — Angenommen die Wetterdaten sind geladen und die aktuelle Temperatur oder der Tagestiefstwert liegt bei 0 °C oder darunter, wenn das Dashboard angezeigt wird, dann steht unter jeder heute offenen Gewohnheit mit „Draußen“ die Hinweisbox „Heute wird es frostig – zieh dich warm an.“ Treffen Regen und Frost zu, steht dort stattdessen ein einziger Hinweis: „Heute sind Regen und Frost angesagt – plane ein Zeitfenster oder eine Alternative und zieh dich warm an.“
- [ ] **AC-11** — Angenommen eine offene Outdoor-Gewohnheit zeigt einen Wetterhinweis, wenn der Nutzer sie abhakt, dann verschwindet der Hinweis sofort ohne Neuladen, und nach dem Zurücknehmen erscheint er wieder. Gewohnheiten ohne „Draußen“ bekommen nie einen Hinweis, und ist weder Regen noch Frost angesagt, erscheint keiner.

### Datenschutz und Zugriff
- [ ] **AC-12** — *(Datenschutz, Datenminimierung, Art. 5 Abs. 1 lit. c und Art. 25 DSGVO)* Angenommen der Nutzer sucht einen Ort oder das Dashboard holt das Wetter, wenn die Anfrage an Open-Meteo geht, dann enthält sie nur den Suchbegriff bzw. die Koordinaten des Wohnorts, keine E-Mail-Adresse und keine Nutzerkennung, und der Browser des Nutzers kontaktiert Open-Meteo nicht selbst, sodass Open-Meteo seine IP-Adresse nicht erfährt. Gespeichert wird nur der gewählte Ort (Anzeigename und Koordinaten der Ortsmitte aus der Ortssuche), nie der Suchbegriff und nie Wetterdaten.
- [ ] **AC-13** — *(Datenschutz und Sicherheit, Art. 32 DSGVO, SEC-03)* Angenommen zwei Nutzer A und B haben je einen Wohnort, wenn A den Wohnort von B lesen, setzen, ändern oder entfernen will, auch direkt über die Supabase-Schnittstelle mit As Sitzung, dann bekommt A keine Daten von B, und nichts wird verändert. Ein nicht angemeldeter Aufruf bekommt gar keine Daten.
- [ ] **AC-14** — *(Datenschutz, Art. 13 DSGVO)* Angenommen jemand öffnet die Seite „Datenschutz“, wenn er sie liest, dann nennt sie den Wohnort (Ort mit Koordinaten, freiwillig), dass das Wetter von Open-Meteo kommt und dorthin nur der Suchbegriff bzw. der Ort geht, nicht die E-Mail-Adresse, und dass der Wohnort jederzeit in den Einstellungen entfernt werden kann.

## Grenzfälle
- **EC-1** — Angenommen die Ortssuche findet nichts (z. B. „Xyzabc“), wenn die Antwort kommt, dann erscheint „Kein Ort gefunden. Prüfe die Schreibweise.“, und der bisherige Wohnort bleibt unverändert.
- **EC-2** — Angenommen der Suchbegriff ist nach Entfernen der Leerzeichen am Rand kürzer als 2 oder länger als 100 Zeichen, wenn der Nutzer „Suchen“ klickt, dann erscheint am Feld eine verständliche Meldung, und es wird nicht gesucht.
- **EC-3** — Angenommen die Ortssuche ist nicht erreichbar oder antwortet nicht innerhalb von 5 Sekunden, wenn der Nutzer sucht, dann erscheint „Ortssuche gerade nicht verfügbar, bitte erneut versuchen.“, und der bisherige Wohnort bleibt unverändert.
- **EC-4** — Angenommen das Speichern oder Entfernen des Wohnorts schlägt fehl (keine Verbindung, Supabase nicht erreichbar), wenn der Fehler auftritt, dann erscheint „Konnte nicht gespeichert werden, bitte erneut versuchen.“, und der Abschnitt zeigt weiter den bisherigen Stand.
- **EC-5** — Angenommen der Nutzer klickt einen Treffer doppelt oder speichert in zwei Tabs verschiedene Orte, wenn die Anfragen ankommen, dann gilt der zuletzt gespeicherte Ort vollständig. Name und Koordinaten gehören immer zum selben Ort, und nach dem Neuladen zeigen beide Tabs diesen Ort.
- **EC-6** — Angenommen der aktuelle Zustand ist Niesel, Regen, Schauer, Gewitter, Schnee, Schneeregen oder gefrierender Regen, wenn die Hinweise bestimmt werden, dann zählt das als „es regnet gerade“ (AC-9). Bewölkt, Nebel und Sonne zählen nicht.
- **EC-7** — Angenommen der Wohnort liegt in einer anderen Zeitzone als Deutschland, wenn die Wetterkarte angezeigt wird, dann beziehen sich Tageswerte, Regenwahrscheinlichkeit und „Stand“ auf den heutigen Tag und die Uhrzeit am Wohnort. Welcher Tag für das Abhaken „heute“ ist, bestimmt weiter PROJ-3 (Europe/Berlin).
- **EC-8** — Angenommen Open-Meteo liefert einzelne Tageswerte nicht (z. B. keine Regenwahrscheinlichkeit), wenn die Karte angezeigt wird, dann steht an dieser Stelle „–“, und der Hinweis wird nur aus den vorhandenen Werten bestimmt. Fehlen die aktuellen Werte ganz, gilt AC-8.
- **EC-9** — Angenommen der Nutzer ändert bei einer Gewohnheit „Draußen“ oder legt eine Outdoor-Gewohnheit neu an, wenn er speichert, dann erscheint oder verschwindet der Wetterhinweis passend, ohne dass er die Seite neu laden muss.
- **EC-10** — Angenommen die Gewohnheiten lassen sich nicht laden (PROJ-3, EC-3), die Wetterdaten aber schon, wenn das Dashboard angezeigt wird, dann zeigt die Wetterkarte normal das Wetter. Fehler in der einen Karte lassen die andere unberührt (`docs/app-shell.md`).
- **EC-11** — Angenommen „Erneut versuchen“ in der Wetterkarte wird geklickt, wenn Open-Meteo wieder antwortet, dann erscheinen Wetter und passende Hinweise ohne Neuladen der ganzen Seite. Antwortet es weiter nicht, erscheint nach spätestens 5 Sekunden wieder die Hinweisbox.

## Technische Anforderungen
- Sicherheit: SEC-03 (Zugriff auf Datenebene: AC-13). Externe Antworten von Open-Meteo sind unvertrauenswürdige Eingaben (SEC-02) und werden vor der Anzeige geprüft.
- Verfügbarkeit: Fällt Open-Meteo aus, laufen die Gewohnheiten weiter (PRD, bestätigte Grenze): AC-8, EC-3, EC-10, EC-11. Grenze 5 Sekunden bis zur Hinweisbox, gemessen bei `/qa` mit blockiertem bzw. verzögertem Dienst.
- Nutzbarkeit: Der Weg „Registrierung → erste abgehakte Gewohnheit unter zwei Minuten“ (PRD) wird nicht verlängert. Der Wohnort ist freiwillig (AC-7), und die Wetterkarte blockiert die Gewohnheiten nicht (AC-8).
- Datenschutz: Zweck „Wetter am Wohnort anzeigen“ in `docs/privacy.md`. Löschung des Wohnorts mit dem Konto über PROJ-1 (Konto löschen entfernt das Profil), einzeln über AC-5.
- Zeitliche Abläufe: konkurrierendes Speichern des Wohnorts (EC-5). Keine begrenzte Ressource, kein Statusablauf, kein Auslöser von außen.

## Offene Fragen
- [ ] Region und Betreiber von Open-Meteo sind nicht ermittelt. Vor einer Veröffentlichung prüfen und in `docs/privacy.md` eintragen.
- [ ] Vor einer Veröffentlichung: Braucht es für Open-Meteo einen AVV oder einen Anbieter mit AVV, obwohl nur Ort bzw. Koordinaten ohne Nutzerkennung übermittelt werden? Die Frage steht für einen Anwalt in `docs/privacy.md`. Für dieses unveröffentlichte Praxisprojekt wird sie nicht umgesetzt.

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Wohnort über Ortssuche mit bis zu 5 Treffern, Nutzer wählt selbst | verhindert Verwechslungen gleichnamiger Orte (Frankfurt am Main / Frankfurt (Oder)) | 2026-12-20 |
| Suche mit „Suchen“ bzw. Eingabetaste, keine Vorschläge beim Tippen | weniger Anfragen an Open-Meteo, einfacher zu bauen und zu prüfen. Kann später über `/refine` kommen. | 2026-12-20 |
| Ortssuche weltweit, Anzeige auf Deutsch | kostet nichts extra. Wer im Ausland wohnt, soll nicht ausgeschlossen sein. | 2026-12-20 |
| Wetterkarte zeigt aktuelles Wetter plus Tageshoch/-tief und Regenwahrscheinlichkeit für heute | genug für die Tagesplanung, ohne Stundenverlauf oder Mehrtagesprognose | 2026-12-20 |
| Regen = es regnet/schneit gerade ODER Regenwahrscheinlichkeit heute ≥ 50 %; Frost = jetzt oder Tagestief ≤ 0 °C | warnt schon morgens vor dem angekündigten Nachmittagsregen. Schnee zählt als Niederschlag. | 2026-12-20 |
| Hinweis nur an offenen Outdoor-Gewohnheiten, verschwindet beim Abhaken; bei Regen und Frost ein kombinierter Satz | der Hinweis soll beim Planen helfen, nicht erledigte Dinge kommentieren. Ein Satz statt zwei Boxen hält die Zeile ruhig. | 2026-12-20 |
| Ohne Wohnort: Karte mit Link „Wohnort festlegen“, kein Zwang | stört den Weg zur ersten Gewohnheit nicht und macht die Funktion trotzdem auffindbar | 2026-12-20 |
| Wohnort lässt sich ohne Nachfrage entfernen | Datensparsamkeit beim Standort. Ein Ort ist in Sekunden neu gesucht, nichts geht unwiederbringlich verloren. | 2026-12-20 |
| Bei Ausfall von Open-Meteo: Hinweisbox nach spätestens 5 Sekunden, keine Wetterhinweise | die Gewohnheiten dürfen nie auf das Wetter warten. Lieber kein Hinweis als ein falscher. | 2026-12-20 |
| Wetter bei jedem Aufruf frisch, mit „Stand HH:MM“, kein automatisches Nachladen | passt zum Datenmodell (nichts gespeichert). Für eine Tages-App reicht das Neuladen. | 2026-12-20 |
| Tageswerte und „Stand“ in der Ortszeit des Wohnorts, Abhaken weiter nach deutscher Zeit | Wetter gehört zum Ort. Die Tagesgrenze der Gewohnheiten bleibt wie in PROJ-3 festgelegt. | 2026-12-20 |
| Keine Obergrenze für die Zahl der Akzeptanzkriterien | Vorgabe des Nutzers für dieses Feature | 2026-12-20 |
