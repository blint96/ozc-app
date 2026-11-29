# Proces Spec-Driven Development

## Warstwy dokumentacji

```
constitution.md      ← zasady nadrzędne (rzadko się zmieniają)
      │
product.md           ← CO i DLACZEGO: wizja, role, zakres
      │
features/*.md        ← CO dokładnie: user stories + kryteria akceptacji (testowalne)
      │
design/*.md          ← JAK: architektura, model danych, trasy, decyzje techniczne
      │
tasks.md             ← KIEDY i W JAKIEJ KOLEJNOŚCI: małe zadania z odnośnikami do REQ
      │
kod + testy          ← implementacja, testy nazwane ID wymagań
```

## Cykl pracy nad funkcją

1. **Specify** — napisz/zmień `features/NN-nazwa.md` (status `Draft`).
2. **Clarify** — wypisz wątpliwości do `open-questions.md`, rozstrzygnij je, zaktualizuj spec.
3. **Plan** — uzupełnij `design/` (model danych, trasy, przypadki brzegowe). Status speca → `Approved`.
4. **Tasks** — rozbij na zadania w `tasks.md` (każde ≤ ~0,5 dnia, z listą REQ).
5. **Implement** — kod + testy; test akceptacyjny na każde kryterium `AC`.
6. **Verify** — wszystkie AC zielone → status speca `Done`.

## Konwencje

- **ID wymagań:** `REQ-<OBSZAR>-<NNN>`, np. `REQ-RES-004`.
  Obszary: `AUTH`, `EVT`, `MAP`, `RES`, `CAR`, `VOTE`, `ADM`, `OPS`, `ORG` (szkic).
- **Kryteria akceptacji:** format *Given / When / Then*, ID `AC-<OBSZAR>-<NNN>`.
- **Priorytety (MoSCoW):** `MUST` (MVP), `SHOULD` (przed pierwszym zlotem), `COULD` (później).
- **Statusy speca:** `Draft` → `Approved` → `In progress` → `Done`.

## Indeks specyfikacji

| Plik | Obszar | Status |
|---|---|---|
| [features/01-auth.md](features/01-auth.md) | Konta, logowanie, role | Done (MUST+SHOULD; COULD AUTH-013 — backlog) |
| [features/02-events.md](features/02-events.md) | Wydarzenia (wiele edycji) | Done (COULD EVT-009 — backlog) |
| [features/03-map-houses.md](features/03-map-houses.md) | Mapa ośrodka i domki | Done (COULD MAP-026 częściowo: legenda) |
| [features/04-reservations.md](features/04-reservations.md) | Rezerwacja miejsc | Done (COULD RES-012 — backlog) |
| [features/05-cars.md](features/05-cars.md) | Samochody (zdjęcia, nazwy) | Done (w tym zgłoszenia uczestników CAR-008…014 — M8) |
| [features/06-voting.md](features/06-voting.md) | Kategorie i głosowanie | Done (COULD VOTE-010 — backlog) |
| [features/07-notifications.md](features/07-notifications.md) | E-maile systemowe | Done (COULD ADM-005 — backlog) |
| [features/08-deployment.md](features/08-deployment.md) | Wdrożenie (k3s), backup | In progress — lokalnie Done; produkcja k3s `czegokolwiek.pl` (TV.7–TV.8) |
| [features/09-multi-tenancy.md](features/09-multi-tenancy.md) | Wiele zlotów i organizatorów | Draft — szkic, nie realizować |
| [design/architecture.md](design/architecture.md) | Architektura | Done |
| [design/data-model.md](design/data-model.md) | Model danych | Done |
| [design/routes.md](design/routes.md) | Strony, akcje, API | Done |
