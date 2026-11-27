# Otwarte pytania

## Rozstrzygnięte (2026-11-27)

| # | Pytanie | Decyzja | Zaktualizowane |
|---|---|---|---|
| Q1 | Miejsce czy cały domek? | **Sloty.** Domek ma N nierozróżnialnych slotów, rezerwuje się 1 slot. | 03, 04, data-model |
| Q2 | Rezerwacja dla znajomych bez konta? | **Nie.** 1 rezerwacja = 1 slot = 1 uczestnik. Osoby bez konta dodaje ręcznie admin. | 04, data-model |
| Q3 | Płatności? | **Ręcznie** — admin oznacza „opłacone”. | 04 |
| Q5 | Kto głosuje? | **Każdy zalogowany uczestnik**, rezerwacja niewymagana. | 06, data-model |
| Q6 | Ile głosów? | **1 głos na kategorię**, na dowolne auto (auta nie są przypisane do kategorii). | 05, 06, data-model |
| Q9 | Logowanie? | **E-mail (login) + hasło + nick**, bez potwierdzania e-maila. Reset hasła przez admina. | 01, 07, 08, constitution, data-model |
| Q7 | Czy uczestnicy widzą, kto jest w danym domku? | **Tak — po nicku** (zalogowani). Gość widzi tylko obłożenie. | 03, 04 |
| Q13 | Imię i nazwisko wymagane? | **Opcjonalne.** Wymagane tylko e-mail, nick, hasło. | 01, 04 |
| Q12 | Domena / VPS? | **Odłożone.** Na razie praca lokalna; wdrożenie na VPS w osobnym etapie (M-VPS). | 08, tasks |

## Otwarte

| # | Pytanie | Domyślnie | Wpływa na |
|---|---|---|---|
| Q4 | Czy nieopłacona rezerwacja wygasa po X dniach? | Nie (admin anuluje ręcznie). | 04 |
| Q9b | Samodzielny reset hasła przez e-mail? | Nie w MVP — reset robi admin. Do włączenia, gdy będzie SMTP (REQ-AUTH-013). | 01 |
| Q10 | Czy auta zgłaszają uczestnicy? | Tylko admin w MVP; zgłoszenia z moderacją jako COULD. | 05 |
| Q11 | Ile domków i czy plan ośrodka istnieje jako obraz? | ~10–100 domków, plan jako zdjęcie/skan/rysunek. | 03 |
| Q14 | Czy wysyłamy jakiekolwiek e-maile (potwierdzenia rezerwacji)? | **Opcjonalne** — działają tylko gdy skonfigurowano SMTP; lokalnie podgląd w Mailpit. | 07 |
