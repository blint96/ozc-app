export const metadata = { title: "Regulamin i RODO" };

export default function TermsPage() {
  return (
    <div className="prose-simple mx-auto max-w-2xl px-4 py-8 text-sm leading-relaxed">
      <h1>Regulamin serwisu i zasady przetwarzania danych</h1>
      <p>
        Serwis służy do zapisów na zlot motoryzacyjny OZC: rezerwacji miejsc w domkach, przeglądania galerii aut
        i głosowania. Szczegółowy regulamin każdej edycji zlotu znajduje się na stronie wydarzenia.
      </p>
      <h2>Jakie dane zbieramy</h2>
      <ul>
        <li>Wymagane: adres e-mail (login), nick, hasło (przechowywane wyłącznie w postaci skrótu argon2id).</li>
        <li>Opcjonalne: imię, nazwisko, telefon — widoczne tylko dla organizatora.</li>
      </ul>
      <h2>Kto widzi Twoje dane</h2>
      <p>
        Inni uczestnicy widzą wyłącznie Twój <strong>nick</strong> (np. na liście osób w domku). E-mail, imię, nazwisko
        i telefon widzi tylko organizator.
      </p>
      <h2>Twoje prawa</h2>
      <p>
        W każdej chwili możesz zmienić swoje dane w profilu lub usunąć konto. Usunięcie konta anuluje rezerwacje
        w nadchodzących wydarzeniach i anonimizuje oddane głosy.
      </p>
    </div>
  );
}
