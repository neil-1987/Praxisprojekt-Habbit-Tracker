# PROJ-1: Registrierung & Login

<!-- This file (spec.md) is the stable CONTRACT — it defines WHAT, not HOW.
     Owner: /write-spec (creates), /refine (updates). During /build this file is READ-ONLY.
     Technical design lives in design.md, QA results in qa-report.md.
     No status or date fields here: the feature's status lives ONLY in features/INDEX.md,
     and git records when this file changed. -->

## Abhängigkeiten
- Keine. PROJ-2 und PROJ-3 bauen auf diesem Feature auf.

## User Stories
- Als neuer Nutzer möchte ich mich mit E-Mail und Passwort registrieren und sofort loslegen, damit ich ohne Umweg meine Gewohnheiten anlegen kann.
- Als wiederkehrender Nutzer möchte ich mich anmelden und angemeldet bleiben, damit ich täglich mit einem Klick abhaken kann.
- Als Nutzer möchte ich sicher sein, dass nur ich meine Daten sehe, damit meine Gewohnheiten privat bleiben.
- Als Nutzer möchte ich mich abmelden können, damit niemand an einem geteilten Gerät meine Daten sieht.
- Als Nutzer möchte ich mein Konto mit allen Daten löschen können, damit nichts von mir zurückbleibt, wenn ich die App nicht mehr nutze.

## Nicht enthalten
- E-Mail-Bestätigung nach der Registrierung (bewusst weggelassen, siehe Entscheidungen)
- Passwort vergessen / zurücksetzen per E-Mail
- E-Mail-Adresse oder Passwort in der App ändern
- Login über Google, GitHub & Co., Zwei-Faktor-Anmeldung
- CAPTCHA bei der Registrierung (bewusst ersetzt durch eine Bremse, vor einer Veröffentlichung nachrüsten)
- Datenexport in der App (Auskunft erfolgt manuell auf Anfrage, siehe `docs/privacy.md`)
- Das eigentliche Dashboard mit Kopfzeile kommt in PROJ-3. PROJ-1 liefert nur eine geschützte Platzhalter-Startseite.
- Der Wohnort in den Einstellungen kommt in PROJ-2.
- Eine Ankreuzoption „Angemeldet bleiben“

## Akzeptanzkriterien

### Registrierung
- [ ] **AC-1** — Angenommen ein abgemeldeter Besucher ist auf der Registrierungsseite, wenn er eine gültige E-Mail-Adresse, ein Passwort mit mindestens 8 Zeichen und dieselbe Passwort-Wiederholung absendet, dann wird ein Konto angelegt, er ist sofort angemeldet und landet auf der geschützten Startseite.
- [ ] **AC-2** — Angenommen ein Besucher registriert sich, wenn das Passwort kürzer als 8 Zeichen ist, dann erscheint am Passwortfeld eine verständliche Meldung, und es wird kein Konto angelegt.
- [ ] **AC-3** — Angenommen ein Besucher registriert sich, wenn Passwort und Wiederholung nicht übereinstimmen, dann erscheint am Wiederholungsfeld eine Meldung, und es wird kein Konto angelegt.
- [ ] **AC-4** — Angenommen ein Besucher registriert sich, wenn ein Feld leer ist oder die E-Mail-Adresse kein gültiges Format hat, dann erscheint an jedem betroffenen Feld eine eigene Meldung.
- [ ] **AC-5** — Angenommen für eine E-Mail-Adresse existiert bereits ein Konto, wenn sich jemand damit registriert, dann wird kein zweites Konto angelegt, und er sieht den Hinweis, dass die Registrierung nicht möglich ist, mit einem Link zur Anmeldung.
- [ ] **AC-6** — Angenommen eine Registrierung war erfolgreich, wenn das Konto angelegt wird, dann wird automatisch ein leeres Profil für diesen Nutzer angelegt.

### Anmeldung
- [ ] **AC-7** — Angenommen ein Nutzer hat ein Konto, wenn er auf der Anmeldeseite die richtige E-Mail und das richtige Passwort absendet, dann ist er angemeldet und landet auf der geschützten Startseite.
- [ ] **AC-8** — Angenommen ein Anmeldeversuch schlägt fehl, wenn die Fehlermeldung erscheint, dann lautet sie immer „E-Mail oder Passwort ist falsch“, egal ob die Adresse unbekannt oder nur das Passwort falsch ist.
- [ ] **AC-9** — *(Missbrauchsschutz)* Angenommen es gab 5 fehlgeschlagene Anmeldeversuche für dieselbe E-Mail-Adresse innerhalb von 15 Minuten, wenn ein weiterer Versuch erfolgt, auch mit richtigem Passwort, dann wird er abgelehnt, und der Nutzer sieht, dass er es in 15 Minuten erneut versuchen kann.
- [ ] **AC-10** — *(Missbrauchsschutz)* Angenommen von derselben Internetverbindung wurden innerhalb einer Stunde bereits 5 Konten angelegt, wenn eine weitere Registrierung abgesendet wird, dann wird sie abgelehnt mit „Zu viele Registrierungen, bitte später erneut versuchen“.

### Geschützter Bereich und Sitzung
- [ ] **AC-11** — Angenommen ein Besucher ist abgemeldet, wenn er eine geschützte Seite aufruft (Startseite, Einstellungen), dann wird er zur Anmeldeseite umgeleitet und sieht keine geschützten Inhalte, auch nicht kurz.
- [ ] **AC-12** — Angenommen ein Nutzer ist angemeldet, wenn er die Anmelde- oder Registrierungsseite aufruft, dann wird er zur geschützten Startseite umgeleitet.
- [ ] **AC-13** — Angenommen ein Nutzer ist angemeldet, wenn er den Browser schließt und später wieder öffnet, dann ist er weiterhin angemeldet, bis er sich selbst abmeldet.
- [ ] **AC-14** — Angenommen ein Nutzer ist angemeldet, wenn er auf „Abmelden“ klickt, dann ist seine Sitzung beendet, er landet auf der Anmeldeseite, und die Zurück-Taste des Browsers zeigt keine geschützten Inhalte.
- [ ] **AC-15** — Angenommen ein Nutzer ist angemeldet, wenn er die geschützte Startseite sieht, dann gibt es dort einen Link zu den Einstellungen und einen „Abmelden“-Knopf.

### Datenzugriff (Row Level Security)
- [ ] **AC-16** — Angenommen zwei Nutzer A und B haben je ein Profil, wenn A versucht, das Profil von B zu lesen oder zu ändern, auch direkt über die Supabase-Schnittstelle mit As Sitzung, dann bekommt A keine Daten von B, und nichts wird geändert.
- [ ] **AC-17** — Angenommen jemand ist nicht angemeldet, wenn er über die Supabase-Schnittstelle Profile abfragt, dann bekommt er keine Daten.

### Konto löschen und Datenschutz
- [ ] **AC-18** — *(Datenschutz, Art. 17 DSGVO)* Angenommen ein Nutzer ist in den Einstellungen, wenn er auf „Konto löschen“ klickt und im Bestätigungsdialog „Endgültig löschen“ wählt, dann werden sein Konto, sein Profil und alle seine Gewohnheiten und Erledigungen sofort und vollständig gelöscht, er ist abgemeldet und sieht auf der Anmeldeseite „Dein Konto wurde gelöscht“.
- [ ] **AC-19** — Angenommen der Bestätigungsdialog zum Löschen ist offen, wenn der Nutzer „Abbrechen“ wählt oder den Dialog schließt, dann wird nichts gelöscht. Der Dialog sagt vorher klar: „Dein Konto, alle Gewohnheiten und Erledigungen werden endgültig gelöscht. Das lässt sich nicht rückgängig machen.“
- [ ] **AC-20** — *(Datenschutz, Art. 13 DSGVO)* Angenommen ein Besucher ist auf der Anmelde- oder Registrierungsseite oder ein Nutzer in den Einstellungen, wenn er auf „Datenschutz“ klickt, dann sieht er eine kurze Seite, die nennt, welche Daten gespeichert werden (E-Mail, Passwort als Hash, Anmeldedaten, Gewohnheiten, Wohnort), wozu, bei wem (Supabase, Server in der EU) und dass er sein Konto jederzeit selbst löschen kann.
- [ ] **AC-21** — *(Datenschutz, Art. 5 Abs. 1 lit. e DSGVO)* Angenommen die Login- oder Registrierungsbremse hat sich eine E-Mail-Adresse oder Internetverbindung gemerkt, wenn 24 Stunden vergangen sind, dann ist dieser Eintrag gelöscht.
- [ ] **AC-22** — Angenommen ein Konto wurde gelöscht, wenn sich jemand mit dessen alten Zugangsdaten anmeldet, dann schlägt die Anmeldung fehl, und eine neue Registrierung mit derselben E-Mail-Adresse ist möglich.

## Grenzfälle
- **EC-1** — Angenommen ein Besucher klickt zweimal schnell auf „Registrieren“, wenn beide Anfragen ankommen, dann entsteht genau ein Konto, und er sieht keine Fehlerseite.
- **EC-2** — Angenommen Supabase ist nicht erreichbar, wenn jemand sich anmeldet oder registriert, dann erscheint „Dienst gerade nicht erreichbar, bitte versuche es gleich noch einmal“, und die eingegebene E-Mail-Adresse bleibt im Feld stehen.
- **EC-3** — Angenommen die Sitzung ist abgelaufen oder das Konto wurde in einem anderen Tab gelöscht, wenn der Nutzer die nächste Aktion ausführt, dann landet er auf der Anmeldeseite mit „Bitte melde dich erneut an“.
- **EC-4** — Angenommen jemand gibt die E-Mail-Adresse mit Großbuchstaben oder Leerzeichen am Rand ein („ Max@Example.de “), wenn er sich registriert oder anmeldet, dann wird sie wie „max@example.de“ behandelt.
- **EC-5** — Angenommen beim Löschen des Kontos tritt ein Fehler auf, wenn die Löschung abbricht, dann ist entweder alles gelöscht oder nichts, der Nutzer sieht eine Fehlermeldung und bleibt angemeldet.
- **EC-6** — Angenommen ein Nutzer ist in zwei Tabs angemeldet, wenn er sich in einem Tab abmeldet, dann landet er im anderen Tab bei der nächsten Aktion auf der Anmeldeseite.

## Technische Anforderungen
- Sicherheit: SEC-03 (Zugriff auf Datenebene: AC-16, AC-17) und SEC-04 (Missbrauchsschutz: AC-8 bis AC-10)
- **Dokumentierte Ausnahme (SEC-08):** kein CAPTCHA bei der Registrierung. Ersetzt durch die Bremse aus AC-10, weil die App nicht veröffentlicht wird (`docs/PRD.md` → Nicht-Ziele). Muss vor einer Veröffentlichung nachgerüstet werden.
- Datenschutz: Verarbeitung und Rechtsgrundlagen in `docs/privacy.md`

## Offene Fragen
- [x] Liegt das Supabase-Projekt wirklich in eu-central-1 (Frankfurt)? Ja, vom Nutzer im Dashboard bestätigt (2026-12-20).

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Keine E-Mail-Bestätigung, sofort angemeldet | Mailversand im Free Plan stark begrenzt, Prüfer kommen ohne Postfach-Umweg rein, ohne Passwort-Reset bringt eine bestätigte Adresse kaum Nutzen | 2026-12-20 |
| Passwort mindestens 8 Zeichen, keine Komplexitätsregeln, mit Wiederholung | Länge schützt besser als Pflicht-Sonderzeichen, die Wiederholung fängt Tippfehler ab | 2026-12-20 |
| 5 Fehlversuche / 15 Minuten pro E-Mail | üblicher Wert, bremst Raten, ohne echte Nutzer zu stören | 2026-12-20 |
| Registrierungsbremse 5 / Stunde statt CAPTCHA | App wird nicht veröffentlicht, ein CAPTCHA kostet bei 3 Tagen Zeit zu viel Einrichtung. Dokumentierte Ausnahme. | 2026-12-20 |
| Löschen sofort und vollständig, Bestätigung per Dialog statt Passwort | einfach und eindeutig, Anmeldung ist ohnehin Voraussetzung | 2026-12-20 |
| Angemeldet bis zum Abmelden | tägliche Nutzung, ein erneuter Login jeden Tag wäre lästig | 2026-12-20 |
| Bei bereits registrierter E-Mail wird das offen gesagt (AC-5) | ohne E-Mail-Bestätigung lässt sich das bei der Registrierung kaum verbergen. Der Login (AC-8) verrät dagegen nichts. | 2026-12-20 |
