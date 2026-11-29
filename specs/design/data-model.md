# Model danych

**Status:** Done — finalny schemat: `prisma/schema.prisma` (+ indeksy częściowe w migracji `*_init`).

> Zmiany względem szkicu (T1.1): `Event.terms` (regulamin wydarzenia akceptowany przy rezerwacji, REQ-RES-001),
> `Car.ownerUserId` (powiązanie właściciela z kontem, REQ-CAR-001), `Car.createdAt`, `OutboxEmail.createdAt`,
> relacja `Reservation.event`, indeksy `Session(userId)`, `Reservation(eventId,status)`, `Car(eventId)`,
> `AuditLog(entity,entityId)`, CHECK `House.capacity >= 1`.

## Diagram relacji

```
User ─┬─< Session
      ├─< Reservation >── House >── Event ──< Car ──< CarPhoto
      │                              │  │      │
      └─< Vote >─────────────────────┼──┼──────┘
              └──── VotingCategory >─┘  │
                                        ├── SiteMap ──< MapPoi
                                        └── (House) ──< HousePhoto
```

## Schemat (Prisma, szkic)

```prisma
enum Role              { PARTICIPANT ADMIN }
enum EventStatus       { DRAFT PUBLISHED ARCHIVED }
enum ReservationStatus { CONFIRMED CANCELLED }
enum PaymentStatus     { UNPAID PAID }
enum CarApproval       { PENDING APPROVED REVOKED }   // REQ-CAR-009, REQ-CAR-012

model User {
  id              String    @id @default(cuid())
  email           String    @unique         // login; znormalizowany: trim + lowercase
  nickname        String                    // ksywka — publiczna tożsamość (lista osób w domku)
  // migracja SQL: CREATE UNIQUE INDEX user_nickname_ci ON "User"(lower("nickname"));
  passwordHash    String                    // argon2id
  mustChangePassword Boolean @default(false) // po resecie hasła przez admina
  role            Role      @default(PARTICIPANT)
  firstName       String?                   // opcjonalne, widoczne tylko dla admina
  lastName        String?
  phone           String?
  termsAcceptedAt DateTime?
  deletedAt       DateTime?
  createdAt       DateTime  @default(now())
  sessions        Session[]
  reservations    Reservation[]
  votes           Vote[]
}

model Session {
  id         String   @id @default(cuid())
  tokenHash  String   @unique                // sha256 tokenu z cookie
  userId     String
  expiresAt  DateTime
  createdAt  DateTime @default(now())
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model Event {
  id                   String      @id @default(cuid())
  slug                 String      @unique
  name                 String
  description          String?     // markdown
  location             String?
  coverImage           String?
  startsAt             DateTime
  endsAt               DateTime
  status               EventStatus @default(DRAFT)
  reservationOpensAt   DateTime?
  reservationClosesAt  DateTime?
  votingOpensAt        DateTime?
  votingClosesAt       DateTime?
  votingManualOpen     Boolean     @default(false)
  resultsPublished     Boolean     @default(false)
  createdAt            DateTime    @default(now())
  map        SiteMap?
  houses     House[]
  cars       Car[]
  categories VotingCategory[]
  carSubmissionsEnabled Boolean @default(false) // REQ-CAR-013
}

model SiteMap {
  id        String @id @default(cuid())
  eventId   String @unique
  imagePath String
  width     Int
  height    Int
  event     Event  @relation(fields: [eventId], references: [id], onDelete: Cascade)
  pois      MapPoi[]
}

model MapPoi {
  id    String  @id @default(cuid())
  mapId String
  label String
  icon  String?
  shape Json            // [[x,y],...] znormalizowane 0–1
  map   SiteMap @relation(fields: [mapId], references: [id], onDelete: Cascade)
}

model House {
  id           String  @id @default(cuid())
  eventId      String
  name         String          // "Domek 7"
  description  String?
  capacity     Int             // liczba slotów
  pricePerSlot Int?            // grosze, informacyjnie
  active       Boolean @default(true)
  shape        Json            // [[x,y],...] znormalizowane 0–1
  sortOrder    Int     @default(0)
  event        Event   @relation(fields: [eventId], references: [id], onDelete: Cascade)
  photos       HousePhoto[]
  reservations Reservation[]
  @@unique([eventId, name])
}

model HousePhoto { id String @id @default(cuid()); houseId String; path String; sortOrder Int @default(0)
  house House @relation(fields: [houseId], references: [id], onDelete: Cascade) }

// 1 rezerwacja = 1 slot
model Reservation {
  id            String            @id @default(cuid())
  eventId       String            // denormalizacja dla unikalności per wydarzenie
  houseId       String
  userId        String?           // null = rezerwacja ręczna admina dla osoby bez konta
  contactName   String?           // dla rezerwacji ręcznych
  contactInfo   String?
  notes         String?           // uwagi uczestnika
  adminNote     String?
  status        ReservationStatus @default(CONFIRMED)
  paymentStatus PaymentStatus     @default(UNPAID)
  paidAt        DateTime?
  paidAmount    Int?      // grosze, REQ-RES-014
  createdAt     DateTime          @default(now())
  cancelledAt   DateTime?
  cancelledById String?
  house         House @relation(fields: [houseId], references: [id])
  user          User? @relation(fields: [userId], references: [id])
  @@index([houseId, status])
  // migracja SQL: CREATE UNIQUE INDEX one_active_reservation
  //   ON "Reservation"("userId","eventId") WHERE status = 'CONFIRMED' AND "userId" IS NOT NULL;
}

model Car {
  id          String  @id @default(cuid())
  eventId     String
  name        String
  startNumber Int?
  ownerName   String?
  year        Int?
  description String?
  visible     Boolean @default(true)
  sortOrder   Int     @default(0)
  // REQ-CAR-008…012: zgłoszenia uczestników. Publiczne ⇔ visible && approval = APPROVED.
  approval      CarApproval @default(APPROVED) // auta admina zaakceptowane od razu; zgłoszenie → PENDING
  submittedById String?                        // autor zgłoszenia (null = dodane przez admina), SetNull przy usunięciu konta
  approvedAt    DateTime?
  approvedById  String?
  revokeReason  String?
  // migracja SQL: CREATE UNIQUE INDEX car_one_submission ON "Car"("eventId","submittedById") WHERE "submittedById" IS NOT NULL;
  event       Event   @relation(fields: [eventId], references: [id], onDelete: Cascade)
  photos      CarPhoto[]
  votes       Vote[]
}

model CarPhoto { id String @id @default(cuid()); carId String; thumbPath String; fullPath String
  width Int; height Int; sortOrder Int @default(0); isMain Boolean @default(false)
  car Car @relation(fields: [carId], references: [id], onDelete: Cascade) }

model VotingCategory {
  id          String @id @default(cuid())
  eventId     String
  name        String
  description String?
  icon        String?
  sortOrder   Int    @default(0)
  event       Event  @relation(fields: [eventId], references: [id], onDelete: Cascade)
  votes       Vote[]
  @@unique([eventId, name])
}

// 1 głos na (użytkownik, kategoria); auto dowolne z tego samego wydarzenia
model Vote {
  id         String   @id @default(cuid())
  userId     String?          // null po anonimizacji (usunięcie konta)
  categoryId String
  carId      String
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  category   VotingCategory @relation(fields: [categoryId], references: [id], onDelete: Cascade)
  car        Car            @relation(fields: [carId], references: [id], onDelete: Cascade)
  user       User?          @relation(fields: [userId], references: [id], onDelete: SetNull)
  @@unique([userId, categoryId])
}

model AuditLog  { id String @id @default(cuid()); actorId String?; action String; entity String
  entityId String; data Json?; ip String?; createdAt DateTime @default(now()) }

model OutboxEmail { id String @id @default(cuid()); to String; subject String; html String; text String
  attempts Int @default(0); nextAttemptAt DateTime @default(now()); sentAt DateTime?; lastError String? }

model RateLimit { key String @id; count Int; windowStart DateTime }
```

## Niezmienniki (testowane)
1. `COUNT(*) WHERE houseId=X AND status=CONFIRMED ≤ House.capacity` — REQ-RES-004.
2. Max 1 `CONFIRMED` rezerwacja na (`userId`, `eventId`) — REQ-RES-003 (indeks częściowy).
3. Max 1 głos na (`userId`, `categoryId`) — REQ-VOTE-004.
4. `Vote.car.eventId = Vote.category.eventId` — sprawdzane w domenie (REQ-VOTE-005).
5. Nick unikalny bez względu na wielkość liter — REQ-AUTH-003 (indeks na `lower(nickname)`).
6. Zawsze istnieje co najmniej jeden `ADMIN` — admin nie może odebrać roli sam sobie (REQ-AUTH-008).
