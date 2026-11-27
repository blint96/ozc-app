# Instrukcje dla agentów AI

Projekt prowadzony jest metodą Spec-Driven Development. Zasady:

1. **Spec przed kodem.** Każda zmiana zachowania musi mieć pokrycie w `specs/features/*.md`.
   Jeśli wymaganie nie istnieje — najpierw dopisz/zmień spec, potem kod.
2. **Identyfikatory wymagań** (`REQ-XXX-NNN`) przywołuj w commitach, nazwach testów
   i komentarzach przy nieoczywistej logice, np. `test("REQ-RES-004: nie pozwala przekroczyć liczby slotów")`.
3. **Zadania** bierz z `specs/tasks.md` w kolejności kamieni milowych; po zakończeniu
   oznacz `[x]` i zaktualizuj status speca.
4. **Constitution** (`specs/constitution.md`) jest nadrzędna — nie zmieniaj stacku ani zasad
   bez wpisu w sekcji „Rejestr decyzji”.
5. **Otwarte pytania** (`specs/open-questions.md`) — nie rozstrzygaj ich po cichu w kodzie;
   jeśli implementacja wymaga decyzji, użyj domyślnej opisanej w pytaniu i zaznacz to.
6. Interfejs użytkownika po polsku, kod i nazwy w kodzie po angielsku.
