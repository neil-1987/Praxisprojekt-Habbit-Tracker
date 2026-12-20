# PROJ-1 — Technisches Design: Registrierung & Login

> Das technische Design (das WIE) für PROJ-1. Zwei Leser: der PM (gibt frei) und `/build` (baut danach). Kein Code, aber so genau, dass nichts geraten werden muss.
> Owner: `/architecture`. Der Vertrag (das WAS) steht in `spec.md`, die Aufgaben in `tasks.md`.
> Kein Status- oder Datumsfeld hier, der Status steht nur in `features/INDEX.md`.

## Überblick in einem Absatz

Registrierung, Anmeldung, Abmeldung und Kontolöschung laufen über **Server Actions**. Das Formular schickt die Daten an den Server der App, und der spricht mit Supabase Auth. Passwörter landen so nie in der Adresszeile oder im Browser-Code. Eine **Torwache** (`src/proxy.ts`) prüft bei jedem Seitenaufruf, ob jemand angemeldet ist, und leitet um. Die **Datenbank** schützt sich zusätzlich selbst (Row Level Security), auch wenn jemand die App umgeht. Die **Bremsen** gegen Passwort-Raten und Massenregistrierung zählen in einer eigenen, von außen unlesbaren Tabelle in Supabase. Die Registrierungsbremse sitzt dabei direkt in Supabase und lässt sich nicht umgehen.

## Component Structure

```
Öffentliche Seiten (ohne Kopfzeile, zentrierte Karte)
+-- /anmelden  – Anmeldeseite
|   +-- Hinweisbox (nur wenn nötig): „Dein Konto wurde gelöscht“ / „Bitte melde dich erneut an“
|   +-- Anmeldeformular
|   |   +-- Feld E-Mail
|   |   +-- Feld Passwort
|   |   +-- Fehlermeldung des Formulars (falsche Daten / zu viele Versuche / Dienst nicht erreichbar)
|   |   +-- Button „Anmelden“ (primär, während des Sendens deaktiviert)
|   +-- Link „Noch kein Konto? Registrieren“
|   +-- Link „Datenschutz“
+-- /registrieren  – Registrierungsseite
|   +-- Registrierungsformular
|   |   +-- Feld E-Mail (Meldung am Feld)
|   |   +-- Feld Passwort (Meldung am Feld, Hinweis „mindestens 8 Zeichen“)
|   |   +-- Feld Passwort wiederholen (Meldung am Feld)
|   |   +-- Fehlermeldung des Formulars (E-Mail schon vergeben + Link zur Anmeldung / zu viele Registrierungen / Dienst nicht erreichbar)
|   |   +-- Button „Registrieren“ (primär, während des Sendens deaktiviert)
|   +-- Link „Schon ein Konto? Anmelden“
|   +-- Link „Datenschutz“
+-- /datenschutz  – Datenschutzhinweis (für alle erreichbar, angemeldet wie abgemeldet)

Geschützte Seiten (nur angemeldet)
+-- /  – Platzhalter-Startseite (wird in PROJ-3 zum Dashboard)
|   +-- Seitenkopf „Willkommen“ + angemeldete E-Mail-Adresse
|   +-- Link „Einstellungen“
|   +-- Button „Abmelden“
+-- /einstellungen  – Einstellungen
    +-- Seitenkopf „Einstellungen“ + Link zurück zur Startseite
    +-- (Platz für den Abschnitt „Wohnort“ – kommt in PROJ-2)
    +-- Abschnitt „Konto“
    |   +-- Button „Konto löschen“ (Fehlerfarbe, Umriss)
    |   +-- Bestätigungsdialog (shadcn AlertDialog)
    |       +-- Text: „Dein Konto, alle Gewohnheiten und Erledigungen werden endgültig gelöscht. Das lässt sich nicht rückgängig machen.“
    |       +-- „Abbrechen“ / „Endgültig löschen“ (während des Löschens deaktiviert, mit Ladeanzeige)
    +-- Link „Datenschutz“
```

Die Formulare nutzen die vorhandenen shadcn-Bausteine (`card`, `field`, `input`, `label`, `button`, `alert`, `alert-dialog`, `sonner`). Eigene Varianten davon werden nicht gebaut.

## Code Structure

| Modul / Pfad | Aufgabe und Schnittstelle | Erlaubte Abhängigkeiten |
| --- | --- | --- |
| `src/features/auth/auth.schema.ts` | Prüfregeln (rein): Registrierung (E-Mail, Passwort ≥ 8 Zeichen, Wiederholung gleich) und Anmeldung (E-Mail, Passwort nicht leer). Die E-Mail wird vor allem anderen getrimmt und kleingeschrieben (EC-4). Feldgenaue deutsche Meldungen. | Zod |
| `src/features/auth/auth.rules.ts` | Reine Regeln: übersetzt ein Ergebnis von Supabase oder der Bremse in einen festen Ergebnis-Code (`ok`, `ungueltige_eingabe`, `falsche_zugangsdaten`, `email_vergeben`, `zu_viele_versuche`, `zu_viele_registrierungen`, `dienst_nicht_erreichbar`) und den zugehörigen Anzeigetext. Bildet die Schlüssel für die Bremse („login-konto:<email>“, „login-quelle:<ip>“). | nur Typen |
| `src/features/auth/auth.data.ts` | Nur Server (`server-only`): aktueller Nutzer (`getCurrentUser`, prüft beim Auth-Server, nicht nur das Cookie), Bremse abfragen und Fehlversuch zählen, eigenes Konto löschen. Spricht ausschließlich über den Server-Client aus `src/lib/supabase/server.ts`. | `src/lib/supabase/server.ts`, `auth.rules.ts` |
| `src/features/auth/auth.actions.ts` | Server Actions (`'use server'`): `registrieren`, `anmelden`, `abmelden`, `kontoLoeschen`. Jede prüft die Eingabe erneut mit dem Schema (Server vertraut dem Browser nicht), ruft Bremse und Supabase auf, gibt ein Ergebnis mit Code, Meldung und der zurückzuschreibenden E-Mail zurück oder leitet weiter. | `auth.schema.ts`, `auth.rules.ts`, `auth.data.ts` |
| `src/features/auth/components/` | `login-form.tsx`, `signup-form.tsx` (Client Components mit react-hook-form, Prüfung schon beim Tippen und Absenden über Server Action), `logout-button.tsx`, `delete-account-section.tsx` (mit Bestätigungsdialog), `auth-notice.tsx` (Hinweisbox anhand des Grundes in der Adresse). | shadcn-Bausteine, `auth.schema.ts`, `auth.actions.ts` |
| `src/lib/supabase/proxy.ts` | Gemeinsame Infrastruktur: frischt die Supabase-Sitzung bei jedem Aufruf auf (Cookies lesen und schreiben) und liefert den Nutzer zurück. | `@supabase/ssr` |
| `src/proxy.ts` | Torwache (Next.js 16): ruft den Helfer oben auf. Geschützte Pfade ohne Nutzer → `/anmelden`. `/anmelden` und `/registrieren` mit Nutzer → `/`. Lässt `/datenschutz` und statische Dateien durch. | `src/lib/supabase/proxy.ts` |
| `src/app/(auth)/layout.tsx`, `anmelden/page.tsx`, `registrieren/page.tsx` | Öffentliche Seiten mit zentrierter Karte, binden die Formulare ein. | Feature-Komponenten |
| `src/app/(app)/layout.tsx`, `page.tsx`, `einstellungen/page.tsx` | Geschützte Seiten. Das Layout ruft `getCurrentUser` auf und leitet ohne Nutzer zur Anmeldung um. Das ist die zweite Kontrolle hinter der Torwache. Die bisherige Start-Seite `src/app/page.tsx` wird durch `(app)/page.tsx` ersetzt. | `auth.data.ts`, Feature-Komponenten |
| `src/app/datenschutz/page.tsx` | Statischer Datenschutzhinweis (AC-20). | — |
| `src/app/layout.tsx`, `src/app/globals.css` | App-weit, einmalig mit diesem ersten Feature: `lang="de"`, Farb-Tokens, Radius und Schriftgrößen aus `docs/design-system.md`, dunkler Modus folgt dem System (vorhandenes `next-themes`), Toast-Ausgabe (`sonner`). | — |
| `supabase/migrations/` | Drei Migrationen, siehe Data Model. | — |

Tests liegen jeweils neben der Datei (`auth.schema.test.ts`, `auth.rules.test.ts` …).

## Footprint

- **Code und Tests:** `src/features/auth/**`, `src/lib/supabase/proxy.ts`, `src/proxy.ts`, `src/app/(auth)/**`, `src/app/(app)/**`, `src/app/datenschutz/page.tsx`, Anpassungen an `src/app/layout.tsx` und `src/app/globals.css`. Die alte `src/app/page.tsx` entfällt.
- **Migrationen, Tabellen, Zugriffsregeln:** Tabelle `profiles` (RLS: nur eigenes Profil lesen und ändern), Tabelle `auth_throttle` (RLS an, keine Regeln, von außen nicht lesbar), Datenbankfunktionen `handle_new_user` (Profil bei Registrierung anlegen), `throttle_check`, `throttle_record_failure`, `hook_signup_throttle` (Registrierungsbremse), `delete_own_account`. Ein geplanter Aufräumjob (pg_cron) für `auth_throttle`.
- **Umgebungsvariablen:** keine neuen. Genutzt werden `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Ein geheimer Schlüssel (`service_role` / `sb_secret_…`) wird **nicht** gebraucht.
- **Pakete:** keine neuen. Vorhanden und genutzt: `@supabase/ssr`, `@supabase/supabase-js`, `zod`, `react-hook-form`, `@hookform/resolvers`, `next-themes`, `sonner`.
- **Anknüpfungspunkte:** `src/proxy.ts` (Torwache für alle Seiten), Route Groups `(auth)` und `(app)`, Supabase Auth (Hook „Before User Created“), Supabase Datenbank.

## Quality and Failure Behavior

| AC/EC | Bedingung und messbare Grenze | Mechanismus | Geplanter Nachweis |
| --- | --- | --- | --- |
| AC-9 | 6. Versuch nach 5 Fehlversuchen für dieselbe E-Mail in 15 Min wird abgelehnt, auch mit richtigem Passwort | Server Action fragt **vor** der Passwortprüfung `throttle_check` für „login-konto:<email>“, zählt jeden Fehlversuch mit `throttle_record_failure` | Unit-Test der Regeln, dazu `/qa`: 6 Fehlversuche gegen ein Konto, der 6. (mit richtigem Passwort) wird abgelehnt |
| AC-9 (Quelle) | 20 Fehlversuche von derselben Verbindung in 15 Min, egal für welche Konten → weitere Versuche abgelehnt | zweiter Zähler „login-quelle:<ip>“ im selben Mechanismus (SEC-04: pro Konto **und** pro Quelle) | `/qa`: dasselbe falsche Passwort gegen mehrere Adressen |
| AC-10 | 6. Registrierung derselben Verbindung in 1 Stunde wird abgelehnt | Supabase-Hook „Before User Created“ zählt pro IP-Adresse, die Supabase selbst sieht. Er greift auch, wenn jemand die App umgeht. | `/qa`: 6 Registrierungen nacheinander |
| AC-16, AC-17 | fremde und anonyme Zugriffe auf `profiles` liefern keine Zeilen | RLS: Lesen und Ändern nur, wenn die Profil-ID gleich der angemeldeten Nutzer-ID ist. Anonym gibt es keine Regel, also keinen Zugriff. | `/qa`: Abfrage mit Sitzung von A nach Profil von B, anonyme Abfrage über die öffentliche Schnittstelle |
| AC-21 | Bremsen-Einträge sind höchstens 24 Stunden alt | stündlicher Aufräumjob löscht Einträge, deren letzter Versuch älter als 23 Stunden ist | `/qa`: Job und Regel in der Datenbank prüfen. Einen echten 24-Stunden-Lauf messen wir nicht. |
| EC-1 | Doppelklick erzeugt genau ein Konto | Button während des Sendens deaktiviert, und Supabase lässt pro E-Mail nur ein Konto zu | `/qa`: Doppelklick, Anzahl der Konten prüfen |
| EC-5 | Löschen ist ganz oder gar nicht | eine einzige Löschanweisung in der Datenbank, und alle abhängigen Daten hängen per „mitlöschen“ am Konto. Bricht sie ab, bleibt alles stehen. | `/qa`: Löschen, danach keine Zeilen mehr für die Nutzer-ID |

**Fehlerarten an den Schnittstellen:**

| Art | Behandlung |
| --- | --- |
| Erwartete Ablehnung (ungültige Eingabe, falsche Daten, E-Mail vergeben, Bremse) | Server Action gibt einen festen Ergebnis-Code mit deutscher Meldung zurück, keine Exception. Das Formular zeigt die Meldung am Feld oder oben im Formular. Die E-Mail bleibt im Feld stehen, das Passwort wird geleert. |
| Nicht angemeldet / Sitzung ungültig (EC-3, EC-6) | Torwache und geschütztes Layout leiten zu `/anmelden?grund=abgelaufen` um, dort erscheint „Bitte melde dich erneut an“. Eine Server Action ohne gültigen Nutzer leitet genauso um und ändert nichts. |
| Supabase nicht erreichbar (EC-2) | Netzwerk- und Zeitfehler werden in der Data-Schicht abgefangen und als `dienst_nicht_erreichbar` zurückgegeben: „Dienst gerade nicht erreichbar, bitte versuche es gleich noch einmal“. Es gibt keine automatische Wiederholung, der Nutzer klickt erneut. Ist die Bremse nicht erreichbar, wird die Anmeldung **abgelehnt** (sicher geschlossen), nicht durchgelassen. |
| Unerwarteter Fehler | Fällt bis zur Fehlerseite von Next.js durch. Es wird ein Eintrag im Server-Log geschrieben, ohne E-Mail-Adresse oder Passwort. Der Nutzer sieht eine allgemeine Meldung mit „Erneut versuchen“. |

Passwörter werden nie geloggt und nie zurück ins Formular geschrieben.

## Data Model

### Profil (`profiles`) – neu
```
Jedes Profil hat:
- ID (UUID, Primärschlüssel) = die ID des Kontos in Supabase Auth
  → gehört zu genau einem Konto. Wird das Konto gelöscht, wird das Profil mitgelöscht.
- Erstellt am (Zeitstempel mit Zeitzone, wird automatisch gesetzt)
- Geändert am (Zeitstempel mit Zeitzone, wird automatisch gesetzt)
(Die Wohnort-Felder fügt PROJ-2 per eigener Migration hinzu. PROJ-1 speichert bewusst nichts weiter, auch keinen Namen und keine Kopie der E-Mail-Adresse.)

Angelegt: automatisch durch die Datenbank, sobald ein Konto entsteht (AC-6). Nutzer legen Profile nie selbst an.
Zugriff: Ein angemeldeter Nutzer darf nur sein eigenes Profil lesen und ändern. Anlegen und Löschen durch Nutzer ist nicht erlaubt.
Anonym: kein Zugriff.
Aufbewahrt: bis zur Kontolöschung.
```

### Bremsen-Zähler (`auth_throttle`) – neu, rein technisch
```
Jeder Eintrag hat:
- Schlüssel (Text, Primärschlüssel), z. B. „login-konto:max@example.de“, „login-quelle:203.0.113.7“, „signup-quelle:203.0.113.7“
- Anzahl (ganze Zahl ≥ 0)
- Fenster-Beginn (Zeitstempel mit Zeitzone)
- Letzter Versuch (Zeitstempel mit Zeitzone)

Zugriff: niemand direkt, weder anonym noch angemeldet (RLS an, keine Regel). Lesen und Schreiben nur über die Funktionen unten.
Aufbewahrt: höchstens 24 Stunden, der stündliche Aufräumjob löscht Einträge mit letztem Versuch älter als 23 Stunden (AC-21).
Enthält personenbezogene Daten (E-Mail, IP-Adresse), siehe docs/privacy.md → Missbrauchsschutz.
```

**Grenzwerte:**

| Bremse | Schlüssel | Grenze | Fenster | Gezählt wird |
|---|---|---|---|---|
| Anmeldung pro Konto | `login-konto:<email>` | 5 | 15 Minuten | jeder Fehlversuch |
| Anmeldung pro Quelle | `login-quelle:<ip>` | 20 | 15 Minuten | jeder Fehlversuch |
| Registrierung pro Quelle | `signup-quelle:<ip>` | 5 | 60 Minuten | jede Registrierung, die Supabase anlegen will |

Das Fenster beginnt mit dem ersten gezählten Versuch. Ist es abgelaufen, beginnt beim nächsten Versuch ein neues mit Zählstand 1. Eine erfolgreiche Anmeldung setzt den Zähler „login-konto“ für diese E-Mail zurück.

## Behaviors & Access

```
Datenbankfunktionen (alle laufen mit erhöhten Rechten, prüfen aber selbst, wer ruft):
- handle_new_user – automatisch beim Anlegen eines Kontos: legt das leere Profil an. Nicht von außen aufrufbar.
- throttle_check(Schlüssel, Grenze, Fenster) → gesperrt ja/nein + Sekunden bis zur Freigabe.
    Aufrufbar von anonym und angemeldet (die Anmeldung passiert ja ohne Sitzung). Verrät nichts außer „gesperrt / nicht gesperrt“.
- throttle_record_failure(Schlüssel, Fenster) – zählt einen Fehlversuch. Aufrufbar von anonym und angemeldet.
    Grenzen und Fenster werden in der Funktion gegen die Tabelle oben geprüft. Nur die bekannten Schlüssel-Präfixe sind erlaubt,
    ein Aufrufer kann keine eigenen Grenzen setzen.
- hook_signup_throttle – von Supabase Auth vor jedem neuen Konto aufgerufen: zählt „signup-quelle:<IP>“ und lehnt ab der 6. Registrierung
    pro Stunde mit HTTP 429 und „Zu viele Registrierungen, bitte später erneut versuchen“ ab. Nur für Supabase Auth ausführbar.
- delete_own_account – löscht das Konto des **aufrufenden** Nutzers (nie ein anderes, es gibt keinen Parameter). Mit dem Konto gehen
    Profil und – sobald PROJ-3 sie anlegt – Gewohnheiten und Erledigungen. Nur für angemeldete Nutzer ausführbar.

Server Actions:
- registrieren(E-Mail, Passwort, Wiederholung)
    1. Eingabe prüfen (Schema) → bei Fehlern feldgenaue Meldungen (AC-2, AC-3, AC-4).
    2. Supabase-Registrierung. Ergebnis: angemeldet → Weiterleitung zu „/“ (AC-1).
       „E-Mail vergeben“ → Meldung mit Link zur Anmeldung (AC-5). Hook lehnt ab → „zu viele Registrierungen“ (AC-10).
- anmelden(E-Mail, Passwort)
    1. Eingabe prüfen.
    2. throttle_check für Konto und Quelle → gesperrt: „Zu viele Versuche. Bitte versuche es in 15 Minuten erneut.“ (AC-9).
       Diese Meldung erscheint auch bei unbekannten Adressen, verrät also nichts.
    3. Supabase-Anmeldung. Falsch → beide Zähler erhöhen, Meldung „E-Mail oder Passwort ist falsch“ (AC-8). Richtig → Kontozähler zurücksetzen,
       Weiterleitung zu „/“ (AC-7).
- abmelden() – Sitzung bei Supabase beenden, Cookies löschen, Weiterleitung zu /anmelden (AC-14).
- kontoLoeschen() – nur angemeldet. delete_own_account aufrufen, danach abmelden und zu /anmelden?grund=geloescht weiterleiten (AC-18).
    Bei Fehler: Meldung im Dialog, nichts gelöscht, weiterhin angemeldet (EC-5).

Seitenzugriff:
- Öffentlich: /anmelden, /registrieren (angemeldet → Umleitung zu „/“, AC-12), /datenschutz (immer).
- Geschützt: alles andere (/, /einstellungen, später weitere). Ohne Nutzer → /anmelden (AC-11), und zwar bevor irgendein Inhalt gerendert wird.
- Geschützte Seiten werden nie zwischengespeichert (dynamisch gerendert), damit die Zurück-Taste nach dem Abmelden nichts zeigt (AC-14).

Abgelehnt wird: jede Datenänderung ohne gültige Sitzung, jeder Zugriff auf ein fremdes Profil, jede Bremsen-Abfrage mit unbekanntem Schlüssel-Präfix.
```

## Dependencies

Keine neuen Pakete. Genutzt werden die vorhandenen:
- `@supabase/ssr`, `@supabase/supabase-js` – Supabase Auth und Datenbank mit Sitzung in Cookies
- `zod`, `react-hook-form`, `@hookform/resolvers` – Formularprüfung im Browser und auf dem Server mit demselben Schema
- `next-themes` – dunkler Modus nach Systemeinstellung
- `sonner` – Toast-Meldungen

## Settings the user makes

| Einstellung | Wo | Wann | Wert | Warum | → AC |
| --- | --- | --- | --- | --- | --- |
| E-Mail-Bestätigung aus | Supabase → Authentication → Sign In / Providers → Email → „Confirm email“ | now | aus | Nutzer sind nach der Registrierung sofort angemeldet | AC-1 |
| Mindestlänge Passwort | Supabase → Authentication → Sign In / Providers → Email → „Minimum password length“ | now | 8 | Supabase prüft die Länge zusätzlich zur App, auch bei direkten Aufrufen | AC-2 |
| Registrierungsbremse aktivieren | Supabase → Authentication → Hooks → „Before User Created“ → Postgres → Funktion `public.hook_signup_throttle` | now (nach der Migration) | aktiviert | sonst zählt die Funktion nie mit | AC-10 |

Bewusst **nicht** eingestellt: CAPTCHA (Produktentscheidung, siehe `spec.md`) und Schutz vor bekannten geleakten Passwörtern (nur in bezahlten Supabase-Plänen).

## Technical Decisions

| Entscheidung | Begründung | Erwogene Alternative | Kompromiss | Datum |
| --- | --- | --- | --- | --- |
| Anmeldung, Registrierung, Löschen als Server Actions (`@supabase/ssr`) | Stack-Anleitung: Auth-Formulare senden per POST an den Server, Passwörter erscheinen nie in der URL. Die Bremse kann vor der Passwortprüfung greifen. | Supabase direkt aus dem Browser aufrufen | etwas mehr Server-Code. Dafür liegt jede Prüfung an einer Stelle. | 2026-12-20 |
| Anmeldebremse in der App mit Zählern in Supabase (`auth_throttle`) | Die Supabase-Funktion für eine Sperre pro Konto („Password Verification Hook“) gibt es nur in den Plänen Teams und Enterprise. Die Zähler in der eigenen Datenbank brauchen keinen weiteren Dienst und keinen Schlüssel. | Upstash Redis (Empfehlung der Stack-Anleitung); Supabase-Hook im Teams-Plan | **Restrisiko:** Wer die App umgeht und Supabase direkt mit dem öffentlichen Schlüssel aufruft, unterliegt nur der festen IP-Bremse von Supabase, nicht unserer Sperre pro Konto. Für ein nicht veröffentlichtes Projekt vertretbar. Vor einer Veröffentlichung: CAPTCHA oder Teams-Hook. | 2026-12-20 |
| Zusätzlicher Zähler pro Quelle (20 / 15 Min) bei der Anmeldung | SEC-04 verlangt zwei Zähler: pro Konto gegen gezieltes Raten, pro Quelle gegen dasselbe Passwort gegen viele Konten | nur pro Konto | Mehrere Personen hinter derselben Verbindung teilen sich die 20 Versuche. Bei unter 20 Nutzern unkritisch. | 2026-12-20 |
| Registrierungsbremse als Supabase-Hook „Before User Created“ | Im Free Plan verfügbar, sitzt in Supabase selbst und greift deshalb auch bei direkten Aufrufen. Sie nutzt die IP-Adresse, die Supabase sieht, die sich also nicht fälschen lässt. | Zähler in der Server Action | Bei einer gehosteten App würde Supabase die Server-IP sehen und alle Nutzer zählten zusammen. Beim lokalen Betrieb ist es die echte Adresse. Vor einer Veröffentlichung anpassen. | 2026-12-20 |
| IP-Adresse für die Anmeldebremse aus dem Header `x-forwarded-for` | Server Actions sehen nur die Header. Lokal läuft kein Proxy davor. | — | Der Header ist ohne vorgeschalteten Host fälschbar. Der Zähler pro Konto bleibt davon unberührt. | 2026-12-20 |
| Bremse „sicher geschlossen“ | Ist der Zähler nicht erreichbar, wird nicht angemeldet, statt die Bremse stillschweigend zu überspringen | „offen“ (weiter ohne Bremse) | Bei einem Datenbank-Ausfall ist auch die Anmeldung aus. Die wäre dann ohnehin gestört. | 2026-12-20 |
| Konto löschen über Datenbankfunktion `delete_own_account` | Löscht genau das eigene Konto mit der Sitzung des Nutzers. Kein geheimer Admin-Schlüssel nötig. Abhängige Daten verschwinden in derselben Anweisung (EC-5). | Admin-API mit `service_role`-Schlüssel auf dem Server | Die Funktion läuft mit erhöhten Rechten und muss streng auf den Aufrufer beschränkt sein. `/qa` prüft das. | 2026-12-20 |
| Profil per Datenbank-Trigger anlegen | Das Profil entsteht in derselben Transaktion wie das Konto, ohne zweiten Schritt, der fehlschlagen kann (AC-6) | in der Server Action nach der Registrierung | Logik in der Datenbank statt im App-Code. Dafür ist sie unabhängig davon, wie das Konto entsteht. | 2026-12-20 |
| Torwache prüft den Nutzer beim Auth-Server (nicht nur das Cookie) | erkennt gelöschte Konten und beendete Sitzungen sofort (EC-3, EC-6) | nur Token lokal prüfen | ein zusätzlicher Aufruf pro Seitenwechsel. Bei der Nutzerzahl unerheblich. | 2026-12-20 |
| Platzhalter-Startseite unter „/“ in der Route Group `(app)` | PROJ-3 baut dort das Dashboard. Gleicher Pfad und gleiches Layout, kein Umzug nötig. | eigene Seite `/start` | – | 2026-12-20 |
| Design-Tokens, Sprache `de` und Dark Mode mit diesem Feature | PROJ-1 baut die ersten Seiten. Ohne die Tokens würden sie im Standard-Look entstehen und später umgebaut. | eigener Aufräum-Schritt später | PROJ-1 fasst einmal app-weite Dateien an (`layout.tsx`, `globals.css`) | 2026-12-20 |
| Aufräumen der Bremsen-Zähler per pg_cron (stündlich) | erfüllt die 24-Stunden-Grenze aus AC-21 auch dann, wenn lange niemand die App nutzt | Aufräumen nur bei jedem Aufruf | eine Erweiterung (pg_cron) muss in der Datenbank aktiv sein. Sie ist im Free Plan enthalten. | 2026-12-20 |

## Open Questions

- [ ] keine

## Notizen aus `/build`

- **`supabase/config.jsonc` statt `config.toml`:** Die aktuelle Supabase-CLI legt die Konfiguration als `.jsonc` an. Es gibt keinen lokalen Stack (Strategie `single`), die Datei wird nur für `supabase db push` gebraucht.
- **Zusätzliche Funktion `throttle_reset_own`:** Setzt nach erfolgreicher Anmeldung den Zähler „login-konto“ zurück, wie unter *Grenzwerte* beschrieben. Sie ist nur für angemeldete Nutzer aufrufbar und nur für die eigene E-Mail. So kann niemand die Sperre eines fremden Kontos aufheben.
- **Hinweis „abgelaufen“:** Die Torwache hängt `?grund=abgelaufen` nur an, wenn die Anfrage noch Supabase-Cookies (`sb-…`) trug. Ein Besucher, der nie angemeldet war, sieht keinen Hinweis.
- **Gebaut ohne Sub-Agenten:** Die `[P]`-Aufgaben liefen nacheinander in einem Kontext. Ebenen, Dateigrenzen und Prüfungen sind dieselben wie geplant.

## Notizen aus `/build` – Fehlerbehebung nach `/qa` (2026-12-20)

Behoben: BUG-1 bis BUG-5 aus `qa-report.md`. Die Entscheidungen zu BUG-2 und BUG-3 hat der Nutzer am 2026-12-20 bestätigt.

- **BUG-1, Bremse in einem Schritt:** Neue Migration `20261220000004_atomic_throttle.sql`. Jeder Anmeldeversuch wird **vor** der Passwortprüfung mit einer einzigen Datenbank-Anweisung gezählt (`throttle_login_attempt` → `throttle_hit`). Diese Anweisung sperrt die Zählerzeile, deshalb bekommen gleichzeitige Versuche 1, 2, 3 …, und alles über der Grenze wird abgelehnt. Nach erfolgreicher Anmeldung löscht `throttle_reset_own` den Konto-Zähler und gibt dem Quellen-Zähler den Versuch zurück. Am Ende zählen also nur Fehlversuche. Der Registrierungs-Hook nutzt denselben Schritt. `throttle_check` und `throttle_record_failure` sind gelöscht.
- **BUG-2, keine Absender-Angabe vom Client:** Die Quelle ist jetzt fest `login-quelle:lokal`, ein gemeinsamer Zähler für die ganze App (20 Fehlversuche / 15 Min). Das ist ehrlich, weil die App nur auf einem Rechner läuft (PRD: kein Deployment). Der Nachteil: Bei einem Angriff ist die Anmeldung für alle kurz gesperrt. **Bei einer Veröffentlichung neu entscheiden** und dann die vertrauenswürdige IP-Angabe des Hosts nutzen. Das ersetzt die Zeile „IP-Adresse aus `x-forwarded-for`“ unter Technical Decisions.
- **BUG-3, Bremse eingeschränkt, Restrisiko akzeptiert (SEC-08-Ausnahme, vom Nutzer bestätigt):** Anonym aufrufbar ist nur noch `throttle_login_attempt(E-Mail)`. Die Funktion nimmt nur eine gültige E-Mail-Adresse an, wählt die Schlüssel selbst und lässt keine Registrierungs-Zähler zu. Eine CHECK-Regel erzwingt dieselbe Form in der Tabelle. **Restrisiko:** Wer den öffentlichen Schlüssel hat, kann Zeilen für erfundene Adressen anlegen und Konten sperren. Konten sperren geht aber ohnehin über das Anmeldeformular selbst, das gehört zum Wesen von AC-9. Die Zeilen verfallen nach 24 h (AC-21). Der Schlüssel wird nicht an den Browser ausgeliefert. **Abgelehnte Alternative:** ein geheimer Server-Schlüssel (`sb_secret_…`). Er schließt die Lücke ganz, umgeht aber jede Zugriffsregel und soll deshalb gar nicht erst in die App.
- **BUG-4, Sicherheits-Header:** In `next.config.ts` stehen jetzt `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy` und HSTS, außerdem kein `X-Powered-By` mehr. Eine vollständige Skript-CSP mit Nonce kommt später (`docs/production/security-headers.md`).
- **BUG-5, keine stille Ablehnung:** `formErrorMessage` in `auth.rules.ts` zeigt die allgemeine Meldung immer dann, wenn kein Feld den Fehler erklärt. Beide Formulare nutzen sie. Neu ist außerdem die Obergrenze von 72 Byte für das Passwort bei der Registrierung, das ist die bcrypt-Grenze von Supabase, mit eigener Feldmeldung.
