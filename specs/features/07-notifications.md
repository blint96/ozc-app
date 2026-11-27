# 07 — Powiadomienia e-mail (opcjonalne)

**Status:** Done (MUST + SHOULD; wymagania COULD w backlogu M7) · **Obszar:** `ADM` (komunikacja)

Logowanie nie używa e-maila (patrz `01-auth.md`), więc SMTP **nie jest wymagany** do działania systemu.
Jeśli skonfigurowano `SMTP_*`, system wysyła powiadomienia informacyjne; jeśli nie — po cichu je pomija.

## Wymagania

| ID | Prio | Wymaganie |
|---|---|---|
| REQ-ADM-001 | SHOULD | Wysyłka przez SMTP konfigurowany env (host, port, user, hasło, nadawca). Brak konfiguracji = funkcja wyłączona, bez błędów. |
| REQ-ADM-002 | SHOULD | E-maile: potwierdzenie rezerwacji (domek, data zamknięcia zapisów = termin anulowania/zmian, link do mapy); anulowanie (przez uczestnika lub admina); przeniesienie przez admina. |
| REQ-ADM-003 | SHOULD | Szablony HTML + tekst, po polsku, z nazwą wydarzenia. |
| REQ-ADM-004 | SHOULD | Błąd wysyłki nie cofa rezerwacji — kolejka `OutboxEmail` z ponowieniami (worker w procesie aplikacji). |
| REQ-ADM-005 | COULD | Wiadomość zbiorcza do uczestników wydarzenia (wszyscy / z rezerwacją / nieopłaceni). |

## Kryteria akceptacji

- **AC-ADM-001** — *Given* brak konfiguracji SMTP, *When* uczestnik zarezerwuje miejsce, *Then* rezerwacja działa normalnie i nic nie trafia do kolejki.
- **AC-ADM-002** — *Given* SMTP skonfigurowany, ale chwilowo niedostępny, *When* uczestnik zarezerwuje miejsce, *Then* rezerwacja jest zapisana, a e-mail wysłany po przywróceniu SMTP (max 5 prób z backoffem).
