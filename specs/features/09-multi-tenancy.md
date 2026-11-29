# 09 — Wiele zlotów i organizatorów (multi-tenancy)

**Status:** Draft — **szkic, NIE realizować** (decyzja właściciela 2026-11-27: plan na później) · **Obszar:** `ORG`

> Ten dokument to szkic kierunku rozwoju. Nie ma jeszcze ID wymagań ani kryteriów akceptacji,
> nie ma zadań w `tasks.md`. Agenci AI: nie implementujcie niczego z tego pliku, dopóki status
> nie zmieni się na `Approved`.

## Wizja
Aplikacja przestaje obsługiwać wyłącznie OZC — staje się platformą, z której korzysta wiele zlotów
(OZC jest jednym z nich).

- Organizator (admin) tworzy własne wydarzenia; **inni organizatorzy ich nie widzą**.
- Organizator ma **link zaproszenia**, który rozdaje uczestnikom; kliknięcie = dołączenie do zlotu,
  a zlot pojawia się uczestnikowi na stronie głównej.
- Jeden użytkownik może należeć do **wielu zlotów** różnych organizatorów (jedno konto na platformie).

## Zidentyfikowane zagrożenia

### Z1. KRYTYCZNE — reset hasła przez admina = przejęcie cudzego konta
Dziś każdy admin resetuje hasło dowolnemu użytkownikowi (REQ-AUTH-007). Przy kontach wspólnych dla wielu
zlotów organizator A mógłby zresetować hasło uczestnikowi, zalogować się jako on i zobaczyć zlot
organizatora B od środka. Zawężenie do „swoich” uczestników nie pomaga (użytkownik należy do obu).

**Propozycja:** rola właściciela platformy (`SUPERADMIN`) — tylko on resetuje hasła; docelowo samodzielny
reset e-mailem (REQ-AUTH-013 z COULD → SHOULD/MUST). Organizator nie resetuje haseł.

### Z2. KRYTYCZNE — brak izolacji między organizatorami (IDOR)
Akcje admina sprawdzają tylko `role === "ADMIN"` (≈31 wywołań `requireAdmin` w 11 plikach) i ufają
`eventId` z formularza/URL. Po zmianie modelu admin B mógłby edytować zlot A przez `/admin/e/{id}/...`
(także eksport CSV, QR, mapa, wybór właściciela auta).

**Propozycja:** jeden guard `requireEventManager(eventId)` zamiast `requireAdmin` wszędzie
+ przekrojowy test integracyjny „obcy organizator → Forbidden” dla **każdej** akcji admina (nowa akcja bez guarda
nie przejdzie CI).

### Z3. Kto może zostać organizatorem
Samodzielne zakładanie zlotów = obce uploady na dysku VPS, spam, potencjalny phishing pod naszą domeną.
**Propozycja:** rola organizatora tylko z nadania superadmina; limity na organizatora (liczba wydarzeń, miejsce na zdjęcia).

### Z4. RODO
Dziś admin widzi wszystkie konta z e-mailami i telefonami. Po zmianie organizator widzi tylko członków swoich zlotów.
Formalnie organizator = administrator danych swoich uczestników, właściciel platformy = podmiot przetwarzający
→ potrzebny regulamin platformy i umowa powierzenia.

### Z5. Współorganizatorzy
OZC ma dziś kilku adminów — „inni admini nie widzą moich wydarzeń” odcięłoby ich po migracji.
Potrzebne członkostwo z rolą (`OWNER` / `MANAGER` / `PARTICIPANT`), nie pojedyncze `ownerId`.

### Z6. Link zaproszenia ≠ slug
Slug jest zgadywalny, a `/e/{slug}` jest dziś publiczne. Link dołączenia = losowy token (128 bit),
z możliwością regeneracji (wyciek) i wyłączenia; opcjonalnie wygaśnięcie lub akceptacja zgłoszeń.
Rate-limit na dołączanie. Slug zostaje globalnie unikalny (podpowiedź sufiksu przy kolizji).

### Z7. Kody QR aut
Wydrukowane QR (`/e/{slug}/auta/{carId}`) służą do głosowania na miejscu. Jeśli głosują tylko członkowie,
osoba skanująca musi się zalogować **i** dołączyć. Propozycja: QR niesie token dołączenia → auto-dołączenie
po zalogowaniu. Konsekwencja: wydrukowany QR to de facto publiczne zaproszenie.

### Z8. Drobniejsze
- Nick globalnie unikalny; widoczny tylko osobom ze wspólnego zlotu.
- Usunięcie uczestnika ze zlotu: propozycja — rezerwacja anulowana, głosy usunięte.
- Wspólny VPS: równoczesne otwarcie zapisów w kilku zlotach — przy „kilkuset na wydarzenie” nadal OK.
- Branding „Zloty OZC” na stronie głównej → neutralna nazwa platformy.

## Szkic planu (kamienie milowe M9)

**M9.0 — Spec i decyzje (bez kodu)**
Uzupełnienie tego pliku o REQ/AC; wpis w Rejestrze decyzji constitution (zmiana ról §3.3);
aktualizacja 01-auth (role, reset), 02-events (widoczność, REQ-EVT-003/004), 04-reservations i 06-voting
(tylko członkowie); pytania do `open-questions.md`.

**M9.1 — Model danych i migracja**
- `Role`: `PARTICIPANT | ORGANIZER | SUPERADMIN`.
- `EventMember(eventId, userId, role: OWNER|MANAGER|PARTICIPANT, joinedAt, removedAt)`, unikalne `(eventId, userId)`.
- `Event.joinToken`, `joinEnabled`, opcjonalnie `joinExpiresAt`.
- Migracja danych: `ADMIN_EMAIL` → `SUPERADMIN`; pozostali admini → `ORGANIZER` + `MANAGER` istniejących zlotów
  (pierwszy admin → `OWNER`); wszyscy obecni użytkownicy → `PARTICIPANT` istniejących zlotów (dziś widzą wszystkie).

**M9.2 — Autoryzacja (rdzeń, najwięcej testów)**
`requireEventManager` / `requireEventOwner` / `requireEventMember` w `domain/policies.ts`; podmiana wszystkich
`requireAdmin` w `/admin/e/[id]/**`, route handlerach (CSV, QR) i `api/events/[slug]/occupancy`;
rezerwacja i głos wymagają członkostwa (sprawdzane w transakcji); test przekrojowy cross-tenant.

**M9.3 — Dołączanie**
`/dolacz/{token}` → (niezalogowany: logowanie/rejestracja z powrotem przez `safe-next`) → „Dołącz do zlotu X”.
Panel: kopiuj link / nowy link / wyłącz dołączanie / lista członków z usuwaniem. Uczestnik może opuścić zlot.

**M9.4 — Strona główna i nawigacja**
Zalogowany: „Moje zloty”. Niezalogowany: landing z logowaniem. REQ-EVT-004 → przekierowanie, gdy użytkownik
ma dokładnie jeden aktywny zlot. `/e/{slug}` tylko dla członków (do decyzji: opcja „publiczny podgląd”).

**M9.5 — Panel organizatora**
`/admin` — tylko zloty, gdzie jestem `OWNER`/`MANAGER`; twórca zlotu = `OWNER`; duplikacja tylko własnych;
zarządzanie współorganizatorami; `/admin/uzytkownicy` → superadmin, organizator widzi tylko członków swoich zlotów.

**M9.6 — Superadmin**
Lista organizatorów, nadawanie/odbieranie `ORGANIZER`, reset haseł, podgląd wszystkich zlotów (wsparcie, nadużycia), limity.

**M9.7 — Utwardzenie**
Audit log z `eventId`; rate-limit dołączania; usuwanie konta cross-tenant (anulowanie rezerwacji we wszystkich
zlotach); E2E „dwóch organizatorów + wspólny uczestnik”; aktualizacja backup/README.

## Decyzje do podjęcia przed `Approved`

| # | Pytanie | Rekomendacja |
|---|---|---|
| ORG-Q1 | Kto zostaje organizatorem? | Tylko z nadania superadmina |
| ORG-Q2 | Kto resetuje hasła? | Tylko superadmin + reset e-mailem, gdy jest SMTP |
| ORG-Q3 | Widoczność zlotu | Tylko członkowie; ewentualnie opcja „publiczny podgląd” |
| ORG-Q4 | QR aut z auto-dołączaniem? | Tak (świadomie: QR = publiczne zaproszenie) |
| ORG-Q5 | Nazwa platformy zamiast „Zloty OZC” | — |
