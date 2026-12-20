# Datenschutz-Übersicht – was dieses Produkt mit personenbezogenen Daten macht

> Die ehrliche Übersicht, welche personenbezogenen Daten dieses Produkt verarbeitet, warum und wie lange.
>
> - Erstellt und aktuell gehalten von `/dsgvo`, ein Eintrag pro Verarbeitungszweck.
> - Wächst mit dem Produkt: Ändert ein Feature, was gespeichert wird, ändert sich auch sein Eintrag.
> - **Flughöhe:** Zwecke, Rechtsgrundlagen, Speicherdauer und wer die Daten noch sieht. Details auf Feldebene stehen in `docs/data-model.md` und den Feature-Designs.
>
> Das entspricht weitgehend dem Verzeichnis von Verarbeitungstätigkeiten (Art. 30 DSGVO), ist aber ein technisches Dokument und keine rechtliche Einreichung. Ob es für deine Situation vollständig ist, entscheidet ein Anwalt oder ein Datenschutzbeauftragter.

**Geltendes Recht:** DSGVO (EU/DE), Regeln in `docs/law/gdpr.md`
**Datenschutz-Aufwand:** lean (`docs/PRD.md` → Rahmenbedingungen)
**Verantwortlicher:** offen, siehe Offene Punkte (Praxisprojekt einer Einzelperson, keine echten Nutzer, kein Deployment)
**Zuletzt geprüft:** 2026-12-20 (`/dsgvo PROJ-3`)

---

## Verarbeitungstätigkeiten

| Zweck | Daten | Wessen | Rechtsgrundlage | Speicherdauer | Beteiligte Auftragsverarbeiter |
|-------|-------|--------|-----------------|---------------|--------------------------------|
| Benutzerkonten betreiben (Registrierung, Anmeldung, Sitzung) – PROJ-1 | E-Mail-Adresse, Passwort-Hash, Anmeldezeitpunkte, IP-Adressen im Auth-Protokoll von Supabase | registrierte Nutzer | Art. 6 Abs. 1 lit. b DSGVO (Vertrag: ohne Konto keine Nutzung) | bis zur Kontolöschung. Die Löschung erfolgt sofort und vollständig. Das Auth-Protokoll von Supabase: siehe Offene Punkte | Supabase |
| Missbrauchsschutz (Login- und Registrierungsbremse) – PROJ-1 | E-Mail-Adresse (fehlgeschlagene Versuche), IP-Adresse bzw. Kennung der Verbindung (Registrierungen) | Personen, die sich anmelden oder registrieren | Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse: Schutz der Konten vor Passwort-Raten und Massenregistrierung) | nur so lange wie das Sperrfenster, höchstens 24 Stunden | Supabase |
| Gewohnheiten führen (anlegen, abhaken, Streak und Wochenübersicht) – PROJ-3 | Name der Gewohnheit (Freitext, max. 50 Zeichen), Kennzeichen „Draußen“, Anlegezeitpunkt, Tage der Erledigung | registrierte Nutzer | Art. 6 Abs. 1 lit. b DSGVO (Vertrag: das ist der Kern des Dienstes) | bis der Nutzer die Gewohnheit oder sein Konto löscht, beides sofort und vollständig. Streak und Wochenübersicht werden berechnet, nicht gespeichert. | Supabase |

## Besondere Kategorien (Art. 9 DSGVO)

- Nicht vorgesehen, aber möglich (geprüft bei PROJ-3): Gewohnheiten sind frei benennbar. Ein Name wie „Tabletten nehmen“ oder „Insulin spritzen“ zusammen mit den täglichen Erledigungen kann Rückschlüsse auf die Gesundheit erlauben. Das Produkt fragt nicht danach und wertet die Namen nicht aus. Der Name ist auf 50 Zeichen begrenzt, es gibt kein Notizfeld. Ob das bei einer Veröffentlichung eine ausdrückliche Einwilligung (Art. 9 Abs. 2 lit. a) braucht, steht unter „Für einen Anwalt“.

## Auftragsverarbeiter

| Dienst | Was er verarbeitet | Region | AVV unterzeichnet | Außerhalb der angemessenen Länder? |
|--------|--------------------|--------|-------------------|------------------------------------|
| Supabase (Datenbank, Auth) | alle Anwendungsdaten, Konten, Auth-Protokoll | eu-central-1 (Frankfurt), vom Nutzer im Dashboard bestätigt am 2026-12-20 | ☐ (Organization Settings → Legal Documents) | US-Unternehmen, Hosting in der EU |

Hosting der App: keins, sie läuft nur lokal. Fehler-Tracking und Analyse: keine.

## Betroffenenrechte – wie sie erfüllt werden

| Recht | DSGVO | So erfüllt es dieses Produkt |
|-------|-------|------------------------------|
| Auskunft / Kopie | Art. 15 | manuell auf Anfrage an den Verantwortlichen. Ein Export in der App ist nicht geplant. |
| Berichtigung | Art. 16 | Wohnort in den Einstellungen (PROJ-2). Gewohnheiten sind in der App bearbeitbar (PROJ-3). Die E-Mail-Adresse wird manuell auf Anfrage geändert. |
| Löschung | Art. 17 | „Konto löschen“ in den Einstellungen löscht sofort Konto, Profil, Gewohnheiten und Erledigungen (PROJ-1) |
| Datenübertragbarkeit | Art. 20 | manuell auf Anfrage (JSON-Export durch den Verantwortlichen) |
| Widerspruch | Art. 21 | gegen den Missbrauchsschutz: manuell auf Anfrage. Die Daten verfallen ohnehin nach höchstens 24 Stunden. |

> Frist: **ein Kalendermonat** (Art. 12 Abs. 3 DSGVO), verlängerbar um zwei Monate bei komplexen Fällen, wenn die Person im ersten Monat informiert wird.

## Offene Punkte

- [ ] Verantwortlichen benennen (Name und Kontakt), sobald echte Personen die App nutzen
- [ ] Speicherdauer des Auth-Protokolls von Supabase (IP-Adressen, Anmeldezeitpunkte) klären, auch für bereits gelöschte Konten
- [ ] AVV mit Supabase abschließen, bevor echte Personendaten verarbeitet werden
- [ ] Vor einer Veröffentlichung: klären, wie mit möglichen Gesundheitsdaten in Gewohnheitsnamen umzugehen ist (siehe unten)
- [ ] Vor einer Veröffentlichung: vollständige Datenschutzerklärung (Anwalt oder seriöser Generator) und Impressum, falls kommerziell

## Für einen Anwalt / Datenschutzbeauftragten

- Die App ist ein Praxisprojekt ohne echte Nutzer und ohne Deployment. Falls sie veröffentlicht wird: Reicht ein kurzer Datenschutzhinweis mit Verweis auf Supabase als Auftragsverarbeiter (US-Unternehmen, Hosting in Frankfurt, EU-US Data Privacy Framework), oder braucht es mehr?
- Gewohnheiten (PROJ-3) sind Freitext. Nutzer können Gewohnheiten mit Gesundheitsbezug eintragen („Tabletten nehmen“), und die täglichen Erledigungen zeigen dann ein Muster. Das Produkt verarbeitet die Namen nur, um sie dem Nutzer selbst anzuzeigen. Reicht dann Art. 6 Abs. 1 lit. b, oder braucht es bei einer Veröffentlichung eine ausdrückliche Einwilligung nach Art. 9 Abs. 2 lit. a bzw. einen Hinweis im Anlegedialog?
