import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-2 text-zinc-600">Nie znaleziono strony.</p>
      <Link href="/" className="mt-6 inline-block text-primary underline">
        Wróć na stronę główną
      </Link>
    </div>
  );
}
