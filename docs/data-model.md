# Datenmodell

> Die app-weite Übersicht, **welche Daten das Produkt speichert und wie sie zusammenhängen**: der gemeinsame Bauplan, an den sich die Tabellen aller Features halten.
>
> - Erstellt von `/init` am 2026-12-20 (erster Gesamtentwurf: Entitäten und Beziehungen).
> - Verfeinert von `/architecture`, sobald ein Feature entworfen wird.
> - **Flughöhe:** Entitäten, Beziehungen und Besitz stehen hier. Spaltentypen, Indizes und genaue Fremdschlüssel werden pro Feature in dessen `design.md` festgelegt.

## Entitäten

| Entität | Was sie darstellt | Gehört / sichtbar für |
|---------|-------------------|-----------------------|
| Konto (`auth.users`, von Supabase verwaltet) | E-Mail, Passwort, Login | nur der Nutzer selbst |
| `profiles` | Ergänzung zum Konto, vor allem der freiwillige Wohnort (Anzeigename und Koordinaten der Ortsmitte für das Wetter; ganz oder gar nicht gesetzt, jederzeit entfernbar, PROJ-2) | nur der Nutzer selbst |
| `habits` | eine tägliche Gewohnheit mit Name und Outdoor-Kennzeichen | nur der Nutzer, der sie angelegt hat |
| `auth_throttle` (technisch, PROJ-1) | Zähler für die Login- und Registrierungsbremse: E-Mail-Adresse oder IP-Adresse mit Anzahl der Versuche, höchstens 24 Stunden alt | niemand direkt; nur Datenbankfunktionen der Bremse |
| `habit_completions` | „Gewohnheit X wurde an Tag Y erledigt“, höchstens ein Eintrag pro Gewohnheit und Tag. Trägt den Besitzer mit, der immer der Besitzer der Gewohnheit ist | nur der Besitzer der Gewohnheit |

Alle eigenen Tabellen haben Row Level Security: Jeder Nutzer liest und ändert nur seine eigenen Zeilen. `auth_throttle` hat RLS ohne jede Regel und ist damit von außen gar nicht lesbar.

## Beziehungen

- Jedes Konto hat genau ein Profil. Es wird bei der Registrierung automatisch angelegt.
- Ein Nutzer hat viele Gewohnheiten, und jede Gewohnheit gehört genau einem Nutzer.
- Eine Gewohnheit hat viele Erledigungen, höchstens eine pro Tag.
- **Streak und Wochenübersicht werden aus den Erledigungen berechnet**, nicht gespeichert.
- Ein Nutzer hat höchstens 20 Gewohnheiten. Erledigungen lassen sich nur für heute (deutsche Zeit) anlegen und zurücknehmen; vergangene Tage sind unveränderlich (PROJ-3).
- **Das Wetter wird nicht gespeichert.** Es wird bei jedem Aufruf frisch von Open-Meteo geholt.
- `auth_throttle` hängt an keinem Konto (es zählt auch Versuche für unbekannte Adressen) und verfällt nach spätestens 24 Stunden.
- Wird ein Konto gelöscht, werden Profil, Gewohnheiten und Erledigungen mitgelöscht. Wird eine Gewohnheit gelöscht, werden ihre Erledigungen mitgelöscht.

## Diagramm

```
Konto (auth.users)
  ├─ hat genau ein  profiles        (Wohnort)
  └─ besitzt viele  habits          (Name, Outdoor)
                      └─ hat viele  habit_completions  (ein Eintrag pro erledigtem Tag)
```

---

_Dieses Dokument lebt weiter. Wenn `/architecture` ein Feature entwirft, das eine Entität einführt oder ändert, aktualisiert es zuerst diese Übersicht, damit spätere Features auf einem korrekten Bild aufbauen._
