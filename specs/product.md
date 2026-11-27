# Produkt — wizja i zakres

## Wizja
Uczestnik zlotu wchodzi na stronę, widzi **mapę ośrodka**, klika domek, widzi ile jest wolnych
miejsc i **rezerwuje miejsce w kilka sekund**. W trakcie zlotu przegląda **samochody**
i **głosuje** w kategoriach. Organizator ma jeden panel, w którym przygotowuje kolejne edycje.

## Role

| Rola | Opis |
|---|---|
| Gość | Niezalogowany. Widzi stronę wydarzenia i mapę z obłożeniem (bez danych osobowych). |
| Uczestnik (`PARTICIPANT`) | Ma konto (e-mail + hasło + nick). Rezerwuje miejsce, zarządza swoją rezerwacją, głosuje. Inni widzą go po nicku. |
| Administrator (`ADMIN`) | Tworzy wydarzenia, mapę, domki, auta, kategorie; zarządza rezerwacjami i wynikami. |

## Słownik

| Termin | Znaczenie |
|---|---|
| Wydarzenie (Event) | Jedna edycja zlotu, np. „OZC 2026”. Ma daty, status i własne dane. |
| Mapa | Obraz planu ośrodka przypisany do wydarzenia, z zaznaczonymi domkami. |
| Domek (House) | Obiekt noclegowy na mapie, ma nazwę/numer, liczbę slotów, opis, cenę. |
| Slot | Jedno nierozróżnialne miejsce w domku (nie wybiera się konkretnego łóżka). |
| Rezerwacja | Zajęcie 1 slotu w domku przez 1 uczestnika (każdy rezerwuje za siebie). |
| Samochód (Car) | Auto zgłoszone/dodane do galerii wydarzenia: nazwa, zdjęcia, opcjonalnie właściciel. |
| Kategoria | Kategoria głosowania, np. „Best in Show”, „Najlepszy JDM”. |
| Głos | Wybór jednego auta w jednej kategorii przez jednego uczestnika. |

## Główne scenariusze (happy path)

1. **Admin** tworzy „OZC 2027” (lub duplikuje 2026 wraz z mapą i domkami), ustawia okno zapisów, publikuje.
2. **Uczestnik** zakłada konto (e-mail, hasło, nick — bez potwierdzania maila), klika domek na mapie, widzi nicki osób, które już tam są, rezerwuje slot.
3. **Uczestnik** widzi swoją rezerwację; może anulować do terminu lub przenieść się do innego domku. Admin ręcznie oznacza wpłaty.
4. **Admin** dodaje auta (zdjęcia, nazwy) i kategorie, otwiera głosowanie.
5. **Każdy zalogowany uczestnik** oddaje po jednym głosie w każdej kategorii — na dowolne auto.
6. **Admin** zamyka głosowanie, widzi wyniki, opcjonalnie je publikuje.

## Zakres MVP (MUST)
- Rejestracja i logowanie (e-mail + hasło + nick), reset hasła przez admina, rola admina.
- Wiele wydarzeń, status i okna czasowe.
- Edytor mapy (upload planu + rysowanie domków) i widok mapy dla uczestnika.
- Rezerwacje slotów z ochroną przed overbookingiem; anulowanie; panel rezerwacji admina (ręczne wpłaty) + eksport CSV.
- Auta (CRUD, wiele zdjęć), kategorie, głosowanie (1 głos/kategorię), wyniki.
- Wdrożenie Docker Compose na VPS, HTTPS, backup.

## Poza zakresem (na razie)
- Płatności online (admin oznacza „opłacone” ręcznie).
- Potwierdzanie e-maila przy logowaniu.
- Rezerwowanie miejsc dla innych osób przez uczestnika.
- Aplikacja mobilna natywna.
- Zgłaszanie aut przez uczestników (COULD — patrz `05-cars.md`).
- Wielojęzyczność.

## Metryki sukcesu
- Zero przypadków overbookingu.
- Rezerwacja od wejścia na mapę do potwierdzenia < 60 s na telefonie.
- Przygotowanie nowej edycji (duplikacja) < 15 min pracy admina.
