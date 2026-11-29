# Plan implementacji

Każde zadanie ≈ ≤ 0,5 dnia. Kolumna „REQ” = wymagania, których AC muszą być zielone, by zamknąć zadanie.
Kamienie milowe są uporządkowane tak, by po każdym istniało działające, wdrażalne demo.

> **Etap obecny: praca lokalna.** Wdrożenie na VPS przeniesione do M-VPS (domena odłożona).
>
> **Stan na 2026-11-27:** M0–M6 zrealizowane (`[x]`). `[~]` = zrobione lokalnie, wymaga powtórzenia na docelowym VPS.
> M7 (COULD) — nierozpoczęte. M8 (zgłoszenia aut, 2026-11-29) — zrealizowane.

## M0 — Fundamenty, środowisko lokalne
| # | Zadanie | REQ |
|---|---|---|
| [x] T0.1 | Init Next.js + TS strict + Tailwind + shadcn/ui + ESLint/Prettier + Vitest + Playwright, `git init` | — |
| [x] T0.2 | `docker-compose.dev.yml` (Postgres + Mailpit), `.env.example` z wartościami lokalnymi | OPS-020, OPS-022 |
| [x] T0.3 | Prisma, pierwsza migracja, skrypty `db:migrate` / `db:reset`, `/api/health` | OPS-021, OPS-006 |
| [x] T0.4 | Osobna baza testowa + harness testów integracyjnych | OPS-024 |
| [x] T0.5 | README „Jak uruchomić lokalnie” | AC-OPS-010 |

## M1 — Konta i wydarzenia
| # | Zadanie | REQ |
|---|---|---|
| [x] T1.1 | Pełny schemat Prisma z `data-model.md` + indeksy (częściowe, `lower(nickname)`) w SQL | — |
| [x] T1.2 | Rejestracja (e-mail, nick, hasło, walidacje, lista słabych haseł) + sesje (cookie, `Session`) | AUTH-001…004, AUTH-011 |
| [x] T1.3 | Logowanie/wylogowanie, rate-limit logowania i rejestracji | AUTH-005, AUTH-010 |
| [x] T1.4 | Profil: zmiana nicku, danych i hasła (unieważnianie innych sesji) | AUTH-006, AUTH-011 |
| [x] T1.5 | Bootstrap admina z env + `npm run admin:create`, `policies.ts`, guard `/admin` | AUTH-008, AUTH-009 |
| [x] T1.5b | Admin: lista użytkowników, nadawanie roli, reset hasła + wymuszona zmiana | AUTH-007, AUTH-008 |
| [x] T1.6 | CRUD wydarzeń w panelu admina, statusy, okna czasowe, strefa czasowa | EVT-001…006, EVT-008 |
| [x] T1.7 | Strona główna + strona wydarzenia `/e/[slug]` | EVT-002…004 |
| [x] T1.8 | Seed: admin, uczestnicy z nickami, wydarzenie (rozszerzany w kolejnych etapach o mapę, domki, auta, kategorie) | OPS-023, AC-OPS-011 |

## M2 — Mapa i domki
| # | Zadanie | REQ |
|---|---|---|
| [x] T2.1 | Pipeline uploadu obrazów (magic bytes, sharp, EXIF strip, WebP, hash) do `./data/uploads` + serwowanie w dev | MAP-001, CAR-003 |
| [x] T2.2 | Komponent `SiteMap` (SVG + zoom/pan + pinch), renderowanie kształtów i liczników slotów | MAP-020, MAP-021, MAP-023 |
| [x] T2.3 | `MapEditor`: prostokąt, wielokąt, zaznaczanie, przesuwanie wierzchołków, usuwanie | MAP-002, MAP-003 |
| [x] T2.4 | Formularz domku (nazwa, sloty, cena, opis, zdjęcia) + walidacje slotów/usuwania | MAP-004…006 |
| [x] T2.5 | Panel domku (sidebar / bottom sheet), deep link `?house=` | MAP-022, AC-MAP-004, AC-MAP-005 |
| [x] T2.6 | Widok listy domków z filtrem „wolne sloty” | MAP-024 |
| [x] T2.7 | Endpoint obłożenia + polling | MAP-025 |

## M3 — Rezerwacje (rdzeń — najwięcej testów)
| # | Zadanie | REQ |
|---|---|---|
| [x] T3.1 | `domain/reservations.reserve` z blokadą + testy współbieżności | RES-001…004, AC-RES-002, AC-RES-003 |
| [x] T3.2 | UI rezerwacji w panelu domku (uwagi, regulamin, „przenieś się” gdy już ma rezerwację) | RES-001, AC-RES-004 |
| [x] T3.3 | „Moja rezerwacja”: podgląd, anulowanie, zmiana domku (atomowo) | RES-005, RES-006 |
| [x] T3.4 | Admin: tabela rezerwacji, filtry, podsumowanie, anuluj/przenieś/opłacone, notatka | RES-007, RES-008 |
| [x] T3.5 | Eksport CSV (UTF-8 BOM) | RES-009 |
| [x] T3.6 | Audit log zmian rezerwacji (z IP) | RES-011 |

**🎯 Po M3 (+ M-VPS): system nadaje się do otwarcia zapisów na domki.**

## M4 — Samochody
| # | Zadanie | REQ |
|---|---|---|
| [x] T4.1 | CRUD aut w panelu admina, flaga „widoczne” | CAR-001, CAR-004, CAR-007 |
| [x] T4.2 | Upload wielu zdjęć (drag & drop, kolejność, zdjęcie główne), weryfikacja HEIC | CAR-002, CAR-003 |
| [x] T4.3 | Galeria aut + strona auta z lightboxem | CAR-006 |

## M5 — Głosowanie
| # | Zadanie | REQ |
|---|---|---|
| [x] T5.1 | CRUD kategorii | VOTE-001 |
| [x] T5.2 | `domain/voting.castVote` (upsert, okno, auto z tego samego wydarzenia) + testy | VOTE-002, VOTE-004, VOTE-005 |
| [x] T5.3 | UI głosowania (mobile-first, postęp „2/3”) + głosowanie ze strony auta | VOTE-003, VOTE-009 |
| [x] T5.4 | Panel wyników admina, otwieranie/zamykanie, publikacja, strona wyników | VOTE-006…008 |

**🎯 Po M5: pełny MVP.**

## M-VPS — Wdrożenie produkcyjne (gdy będzie domena i serwer)
| # | Zadanie | REQ |
|---|---|---|
| [x] TV.1 | `Dockerfile` (standalone, multi-stage), `docker-compose.yml` (app, db, caddy), `Caddyfile`, `migrate deploy` w entrypoincie | OPS-001…004, OPS-007 |
| [x] TV.2 | Lokalny test pełnego stosu pod `http://localhost` | OPS-025 |
| [ ] TV.3 | ~~Wdrożenie na VPS przez Compose~~ — *zastąpione przez TV.7–TV.8 (k3s, Q12)* | OPS-008, AC-OPS-001, AC-OPS-003 |
| [~] TV.4 | Backup/restore + test odtworzenia na czystym serwerze — *skrypty gotowe, test odtworzenia na pustych wolumenach przeszedł lokalnie; powtórzyć na VPS* | OPS-005, AC-OPS-002 |
| [~] TV.5 | Test obciążeniowy k6 (otwarcie zapisów) — *lokalnie p95 = 45 ms, 0 błędów; powtórzyć na VPS 2 vCPU* | AC-OPS-004 |
| [x] TV.6 | CI: lint, typecheck, testy, build i push obrazu | OPS-009 |
| [x] TV.7 | Manifesty k3s (`deploy/k8s/`), sidecar Caddy, Ingress `czegokolwiek.pl`, CronJob backupu, `scripts/deploy-k3s.sh`, `restore-k3s.sh`, `docs/deploy.md` | OPS-030…038 |
| [~] TV.8 | Pierwsze wdrożenie na k3s + weryfikacja — *2026-11-27: health, nagłówki, CF-Connecting-IP, backup, redeploy z zachowaniem danych OK; do zrobienia: test restartu całego serwera (AC-OPS-031), restore na k3s, k6* | AC-OPS-030…032 |

**Kolejność:** M-VPS można robić równolegle z M4–M5; musi być gotowe **przed otwarciem zapisów**.

## M6 — Utrzymanie i „SHOULD”
| # | Zadanie | REQ |
|---|---|---|
| [x] T6.2 | Duplikacja wydarzenia | EVT-007 |
| [x] T6.4 | Ręczne rezerwacje admina dla osób bez konta | RES-010 |
| [x] T6.5 | Kody QR dla aut | VOTE-009 |
| [x] T6.6 | Opcjonalne e-maile (SMTP + outbox): potwierdzenie/anulowanie/przeniesienie | ADM-001…004 |
| [x] T6.7 | Usuwanie konta + anonimizacja | AUTH-012 |
| [x] T6.8 | POI na mapie, tabela domków z edycją masową | MAP-007, MAP-008 |
| [x] T6.9 | Minimalna liczba osób w domku + stan „poniżej minimum” | MAP-010, MAP-027 |
| [x] T6.10 | Ręczna blokada rezerwacji przez admina | RES-013 |
| [x] T6.11 | Kwota wpłaty i niedopłata (admin + uczestnik) | RES-014 |

## M8 — Zgłoszenia aut przez uczestników
| # | Zadanie | REQ |
|---|---|---|
| [x] T8.1 | Spec, Q10, rejestr decyzji, data-model, routes | CAR-008…014 |
| [x] T8.2 | Migracja: `CarApproval`, `Car.submittedById/approvedAt/approvedById/revokeReason`, unikalny indeks 1 zgłoszenie/wydarzenie, `Event.carSubmissionsEnabled`; helper `publicCarWhere` we wszystkich odczytach publicznych (galeria, strona auta, głosowanie, `castVote`, wyniki, QR) | CAR-009, CAR-012 |
| [x] T8.3 | Domena: `submitCar`, `assertCarOwner`, edycja i zdjęcia przez właściciela, `deleteMyCar`, `approveCar`/`revokeCarApproval` z audytem — testy integracyjne | CAR-008, CAR-010, CAR-012, CAR-014 |
| [x] T8.4 | UI uczestnika `/e/[slug]/moje-auto` (formularz i menedżer zdjęć wydzielone do `components/cars`), link w nawigacji | CAR-008, CAR-010 |
| [x] T8.5 | UI admina: zakładka „Do akceptacji”, Zatwierdź / Cofnij akceptację z powodem, przełącznik w ustawieniach wydarzenia, licznik na pulpicie | CAR-011, CAR-012, CAR-013 |
| [x] T8.6 | E-maile o akceptacji / cofnięciu (outbox) + E2E: zgłoszenie → akceptacja → edycja → cofnięcie → ponowna akceptacja | CAR-014, AC-CAR-005…011 |

## M7 — COULD (backlog)
Lista rezerwowa (RES-012), ekran ogłoszenia wyników (VOTE-010),
wysyłka zbiorcza (ADM-005), licznik do otwarcia zapisów (EVT-009), monitoring (OPS-012),
samodzielny reset hasła e-mailem (AUTH-013).
