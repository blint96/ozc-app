import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center animate-fade-up">
      <p className="font-display text-[7rem] font-black leading-none tracking-tighter text-gradient sm:text-[9rem]">404</p>
      <h1 className="mt-2 text-2xl font-bold">Ta trasa prowadzi donikąd</h1>
      <p className="mt-2 text-zinc-600">Nie znaleziono strony.</p>
      <Link href="/" className={buttonClass("default", "lg", "mt-8")}>
        Wróć na stronę główną
      </Link>
    </div>
  );
}
