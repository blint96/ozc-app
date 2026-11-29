/**
 * REQ-OPS-023: dane demo. Uruchamiane przez `npm run seed` (idempotentnie czyści dane demo)
 * i `npm run db:reset`.
 */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

const DAY = 86_400_000;

async function main() {
  const { db } = await import("../src/server/db");
  const { hashPassword } = await import("../src/server/auth/password");
  const { ensureAdmin } = await import("../src/domain/users");
  const { seedMapAndHouses, seedCars } = await import("./seed-media");

  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@ozc.local";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "Admin-ozc-2026!";
  const userPassword = process.env.SEED_USER_PASSWORD ?? "Zlot-demo-2026!";

  // Czyścimy dane domenowe (bez użytkowników spoza seeda).
  await db.$executeRawUnsafe(
    `TRUNCATE "AuditLog","OutboxEmail","RateLimit","Vote","CarPhoto","Car","VotingCategory","Reservation","HousePhoto","House","MapPoi","SiteMap","Event","Session" CASCADE`,
  );

  const { user: admin } = await ensureAdmin(db, {
    email: adminEmail,
    password: adminPassword,
    nickname: process.env.ADMIN_NICK ?? "Organizator",
  });

  const pw = await hashPassword(userPassword);
  const participants = [
    { email: "bambo@ozc.local", nickname: "Bambo", firstName: "Bartek", lastName: "Bambowski", phone: "+48 600 100 200" },
    { email: "kizior@ozc.local", nickname: "Kizior", firstName: "Kamil", lastName: "Kiziorek", phone: null },
    { email: "turbo@ozc.local", nickname: "Turbo Ania", firstName: "Anna", lastName: "Turbińska", phone: "+48 600 300 400" },
    { email: "jdm@ozc.local", nickname: "JDM_Lover", firstName: null, lastName: null, phone: null },
    { email: "zosia@ozc.local", nickname: "Zośka", firstName: "Zofia", lastName: "Gaźnik", phone: null },
    { email: "marek@ozc.local", nickname: "Marek.V8", firstName: "Marek", lastName: "Wałek", phone: null },
  ];
  const users = [];
  for (const p of participants) {
    users.push(
      await db.user.upsert({
        where: { email: p.email },
        update: { nickname: p.nickname, passwordHash: pw, mustChangePassword: false, deletedAt: null, role: "PARTICIPANT" },
        create: { ...p, passwordHash: pw, termsAcceptedAt: new Date() },
      }),
    );
  }

  const now = Date.now();
  const event = await db.event.create({
    data: {
      slug: "ozc-2026",
      name: "OZC 2026",
      location: "Ośrodek „Leśna Polana”, Mazury",
      description: [
        "## Coroczny zlot motoryzacyjny OZC",
        "",
        "Trzy dni aut, ludzi i dobrej zabawy. **Zapisy na domki** odbywają się przez mapę ośrodka.",
        "",
        "- piątek: przyjazd, ognisko",
        "- sobota: wystawa aut, głosowanie",
        "- niedziela: ogłoszenie wyników i wyjazd",
      ].join("\n"),
      terms: "Rezerwacja jest imienna. Wpłatę za miejsce należy przekazać organizatorowi w ciągu 7 dni.",
      startsAt: new Date(now + 40 * DAY),
      endsAt: new Date(now + 42 * DAY),
      status: "PUBLISHED",
      reservationOpensAt: new Date(now - 2 * DAY),
      reservationClosesAt: new Date(now + 30 * DAY),
      votingManualOpen: true,
      carSubmissionsEnabled: true, // REQ-CAR-013
    },
  });

  // Drugie wydarzenie — szkic (widoczny tylko dla admina)
  await db.event.create({
    data: {
      slug: "ozc-zima-2027",
      name: "OZC Zima 2027",
      startsAt: new Date(now + 200 * DAY),
      endsAt: new Date(now + 201 * DAY),
      status: "DRAFT",
    },
  });

  const houses = await seedMapAndHouses(db, event.id);
  const cars = await seedCars(db, event.id, users);
  // REQ-CAR-008/009: zgłoszenie uczestnika czekające na akceptację (bez zdjęć)
  const zosia = users.find((u) => u.nickname === "Zośka");
  if (zosia) {
    await db.car.create({
      data: {
        eventId: event.id,
        name: "Fiat 126p „Maluch”",
        year: 1985,
        description: "Zgłoszenie uczestniczki — czeka na akceptację organizatora.",
        ownerName: zosia.nickname,
        ownerUserId: zosia.id,
        submittedById: zosia.id,
        approval: "PENDING",
        sortOrder: 1000,
      },
    });
  }

  // Kategorie (4)
  const cats = await Promise.all(
    [
      { name: "Best in Show", icon: "🏆", description: "Najlepsze auto zlotu" },
      { name: "Najlepszy JDM", icon: "🇯🇵", description: "Japońska motoryzacja" },
      { name: "Najlepszy klasyk", icon: "🕰️", description: "Auta z duszą" },
      { name: "Najlepszy projekt", icon: "🔧", description: "Własnoręczne modyfikacje" },
    ].map((c, i) => db.votingCategory.create({ data: { ...c, eventId: event.id, sortOrder: i } })),
  );

  // Kilka rezerwacji (Bambo i Kizior w Domku 7 — AC-MAP-006)
  const d7 = houses.find((h) => h.name === "Domek 7")!;
  const d1 = houses.find((h) => h.name === "Domek 1")!;
  const d3 = houses.find((h) => h.name === "Domek 3")!;
  const mk = (houseId: string, userId: string, paid = false, notes?: string) =>
    db.reservation.create({
      data: {
        eventId: event.id,
        houseId,
        userId,
        notes,
        paymentStatus: paid ? "PAID" : "UNPAID",
        paidAt: paid ? new Date() : null,
      },
    });
  await mk(d7.id, users[0].id, true, "Przyjadę w piątek w nocy");
  await mk(d7.id, users[1].id);
  await mk(d1.id, users[2].id, true);
  await mk(d3.id, users[3].id);
  // Domek 3 (pojemność 2) pełny po ręcznej rezerwacji admina
  await db.reservation.create({
    data: { eventId: event.id, houseId: d3.id, contactName: "Wujek Staszek", contactInfo: "tel. 600 000 000" },
  });

  // Kilka głosów
  await db.vote.create({ data: { userId: users[0].id, categoryId: cats[0].id, carId: cars[0].id } });
  await db.vote.create({ data: { userId: users[1].id, categoryId: cats[0].id, carId: cars[0].id } });
  await db.vote.create({ data: { userId: users[2].id, categoryId: cats[0].id, carId: cars[2].id } });
  await db.vote.create({ data: { userId: users[0].id, categoryId: cats[1].id, carId: cars[1].id } });

  console.log("Seed gotowy:");
  console.log(`  admin:       ${admin.email} / ${adminPassword}`);
  console.log(`  uczestnicy:  ${participants.map((p) => p.email).join(", ")} / ${userPassword}`);
  console.log(`  wydarzenie:  /e/${event.slug} (${houses.length} domków, ${cars.length} aut, ${cats.length} kategorie)`);
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
