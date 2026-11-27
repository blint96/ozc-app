# 01 — Konta, logowanie, role

**Status:** Done (MUST + SHOULD; wymagania COULD w backlogu M7) · **Obszar:** `AUTH`

## Decyzja
- Każdy użytkownik ma konto: **e-mail (login) + hasło + nick (ksywka)**.
- **Bez potwierdzania e-maila** — rejestracja od razu tworzy aktywne konto.
- **Nick** jest publiczną tożsamością w systemie: widać go na liście osób w domku, przy rezerwacjach,
  w panelu admina. E-mail i telefon nigdy nie są pokazywane innym uczestnikom.
- Reset hasła bez e-maila: **admin ustawia hasło tymczasowe** w panelu (użytkownik musi je zmienić
  po zalogowaniu). Samodzielny reset przez e-mail — COULD, gdy skonfigurowano SMTP.

## User stories
- Jako uczestnik chcę założyć konto (e-mail, hasło, nick) bez czekania na maila.
- Jako uczestnik chcę, żeby inni widzieli mój nick w domku, a nie mój e-mail.
- Jako uczestnik, który zapomniał hasła, chcę je odzyskać przez organizatora.
- Jako admin chcę mieć panel niedostępny dla zwykłych użytkowników.

## Wymagania

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-AUTH-001 | MUST | **Rejestracja:** e-mail, nick, hasło (+ powtórzenie), akceptacja regulaminu/RODO; opcjonalnie imię i nazwisko, telefon. Po rejestracji użytkownik jest od razu zalogowany z rolą `PARTICIPANT`. |
| REQ-AUTH-002 | MUST | **E-mail:** unikalny, znormalizowany (trim, lowercase), poprawny format. Niepotwierdzany. |
| REQ-AUTH-003 | MUST | **Nick:** wymagany, 3–24 znaki (litery w tym polskie, cyfry, spacja, `_`, `-`, `.`), unikalny bez względu na wielkość liter, bez spacji na początku/końcu. Lista zakazanych nicków (np. `admin`, `organizator`). |
| REQ-AUTH-004 | MUST | **Hasło:** min. 8 znaków, sprawdzenie na liście najpopularniejszych haseł (top 10k), hash argon2id. |
| REQ-AUTH-005 | MUST | **Logowanie:** e-mail + hasło. Komunikat błędu nie zdradza, czy konto istnieje („Nieprawidłowy e-mail lub hasło”). |
| REQ-AUTH-006 | MUST | **Profil:** użytkownik zmienia nick (z zachowaniem unikalności), dane opcjonalne i hasło (wymaga podania obecnego). |
| REQ-AUTH-007 | MUST | **Reset przez admina:** admin ustawia hasło tymczasowe; konto dostaje flagę `mustChangePassword` — po zalogowaniu użytkownik musi ustawić nowe hasło, zanim zrobi cokolwiek innego. |
| REQ-AUTH-008 | MUST | **Role:** pierwszy admin z env (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NICK`) przy starcie lub `npm run admin:create`. Admin nadaje/odbiera rolę `ADMIN` innym kontom w panelu (nie może odebrać jej sam sobie). |
| REQ-AUTH-009 | MUST | Wszystkie trasy `/admin/**` i akcje admina sprawdzają rolę po stronie serwera. |
| REQ-AUTH-010 | MUST | **Rate-limit:** max 10 nieudanych logowań / 15 min na konto i 30 / 15 min na IP; rejestracja max 5 / godz. na IP. |
| REQ-AUTH-011 | MUST | **Sesja:** losowy token w cookie (httpOnly, secure, SameSite=Lax), w bazie tylko hash, ważna 60 dni; wylogowanie usuwa sesję; zmiana hasła unieważnia pozostałe sesje użytkownika. |
| REQ-AUTH-012 | SHOULD | Usunięcie konta przez użytkownika (z podaniem hasła): rezerwacje w nadchodzących wydarzeniach anulowane, głosy zanonimizowane. |
| REQ-AUTH-013 | COULD | Samodzielny reset hasła linkiem e-mail (tylko gdy skonfigurowany SMTP). |

## Kryteria akceptacji

- **AC-AUTH-001** — *Given* formularz rejestracji, *When* użytkownik poda e-mail, nick „Bambo”, hasło i zaakceptuje regulamin, *Then* konto powstaje, użytkownik jest zalogowany bez wysyłania jakiegokolwiek e-maila.
- **AC-AUTH-002** — *Given* istnieje nick „Bambo”, *When* ktoś rejestruje nick „bambo”, *Then* widzi błąd „Ten nick jest już zajęty”.
- **AC-AUTH-003** — *Given* istnieje konto `jan@example.com`, *When* ktoś rejestruje ` Jan@Example.com `, *Then* widzi błąd „Konto z tym e-mailem już istnieje”.
- **AC-AUTH-004** — *Given* hasło `12345678` lub `password`, *When* użytkownik spróbuje go użyć, *Then* walidacja odrzuca je jako zbyt popularne.
- **AC-AUTH-005** — *Given* błędne hasło lub nieistniejący e-mail, *When* użytkownik się loguje, *Then* w obu przypadkach widzi ten sam komunikat.
- **AC-AUTH-006** — *Given* admin ustawił użytkownikowi hasło tymczasowe, *When* użytkownik się zaloguje, *Then* jest przekierowany do zmiany hasła i nie może wejść na inne strony, dopóki go nie zmieni.
- **AC-AUTH-007** — *Given* 10 nieudanych logowań na konto w 15 min, *When* przyjdzie kolejna próba (nawet z poprawnym hasłem), *Then* jest odrzucona z komunikatem o czasowej blokadzie.
- **AC-AUTH-008** — *Given* użytkownik `PARTICIPANT`, *When* wywoła akcję admina (np. bezpośrednio przez fetch), *Then* dostaje 403 i nic się nie zmienia.
- **AC-AUTH-009** — *Given* użytkownik zalogowany na telefonie i laptopie, *When* zmieni hasło na laptopie, *Then* sesja na telefonie zostaje wylogowana.
