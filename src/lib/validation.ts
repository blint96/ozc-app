import { z } from "zod";

// ---------- Konta (REQ-AUTH-002…004) ----------

export const FORBIDDEN_NICKNAMES = [
  "admin",
  "administrator",
  "organizator",
  "organizatorzy",
  "moderator",
  "root",
  "system",
  "ozc",
  "wolne",
];

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const emailSchema = z
  .string()
  .transform(normalizeEmail)
  .pipe(z.email({ error: "Podaj poprawny adres e-mail" }).max(254));

// litery (w tym polskie), cyfry, spacja, _ - .
const NICK_RE = /^[\p{L}\p{N}_.\- ]+$/u;

export const nicknameSchema = z
  .string({ error: "Podaj nick" })
  .refine((v) => v === v.trim(), { error: "Nick nie może zaczynać się ani kończyć spacją" })
  .refine((v) => v.length >= 3 && v.length <= 24, { error: "Nick musi mieć 3–24 znaki" })
  .refine((v) => NICK_RE.test(v), {
    error: "Nick może zawierać litery, cyfry, spację oraz znaki _ - .",
  });

export const passwordSchema = z
  .string()
  .min(8, { error: "Hasło musi mieć co najmniej 8 znaków" })
  .max(200, { error: "Hasło jest za długie" });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

const phoneSchema = z
  .string()
  .trim()
  .max(30)
  .optional()
  .transform((v) => (v ? v : undefined))
  .refine((v) => v === undefined || /^[+\d][\d\s-]{5,}$/.test(v), {
    error: "Nieprawidłowy numer telefonu",
  });

export const registerSchema = z
  .object({
    email: emailSchema,
    nickname: nicknameSchema,
    password: passwordSchema,
    passwordRepeat: z.string(),
    acceptTerms: z.literal(true, { error: "Musisz zaakceptować regulamin i zasady RODO" }),
    firstName: optionalText(60),
    lastName: optionalText(80),
    phone: phoneSchema,
  })
  .refine((d) => d.password === d.passwordRepeat, {
    error: "Hasła nie są identyczne",
    path: ["passwordRepeat"],
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().transform(normalizeEmail),
  password: z.string().min(1, { error: "Podaj hasło" }),
});

export const profileSchema = z.object({
  nickname: nicknameSchema,
  firstName: optionalText(60),
  lastName: optionalText(80),
  phone: phoneSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().optional(),
    newPassword: passwordSchema,
    newPasswordRepeat: z.string(),
  })
  .refine((d) => d.newPassword === d.newPasswordRepeat, {
    error: "Hasła nie są identyczne",
    path: ["newPasswordRepeat"],
  });

// ---------- Wydarzenia (REQ-EVT-*) ----------

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    error: "Slug: małe litery, cyfry i myślniki (np. ozc-2026)",
  })
  .max(60);

const optionalDate = z
  .string()
  .optional()
  .transform((v) => (v ? v : undefined));

export const eventFormSchema = z
  .object({
    name: z.string().trim().min(2, { error: "Podaj nazwę" }).max(120),
    slug: slugSchema,
    description: optionalText(20000),
    location: optionalText(200),
    terms: optionalText(20000),
    startsAt: z.string().min(1, { error: "Podaj datę rozpoczęcia" }),
    endsAt: z.string().min(1, { error: "Podaj datę zakończenia" }),
    reservationOpensAt: optionalDate,
    reservationClosesAt: optionalDate,
    votingOpensAt: optionalDate,
    votingClosesAt: optionalDate,
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  });

// ---------- Mapa i domki (REQ-MAP-*) ----------

export const pointSchema = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]);
export const shapeSchema = z.array(pointSchema).min(3, { error: "Kształt wymaga min. 3 punktów" }).max(200);

export const houseInputSchema = z.object({
  id: z.string().optional(), // brak = nowy domek
  name: z.string().trim().min(1, { error: "Podaj nazwę domku" }).max(60),
  capacity: z.coerce.number().int().min(1, { error: "Min. 1 slot" }).max(100),
  // REQ-MAP-010: null = brak minimum; ≤ capacity sprawdzane w saveMapShapes
  minOccupancy: z.coerce.number().int().min(1, { error: "Min. 1 osoba" }).max(100).nullable().optional(),
  pricePerSlot: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  active: z.boolean().default(true),
  shape: shapeSchema,
  sortOrder: z.number().int().optional(),
});
export type HouseInput = z.infer<typeof houseInputSchema>;

export const poiInputSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1).max(60),
  icon: z.string().trim().max(16).nullable().optional(),
  shape: shapeSchema,
});
export type PoiInput = z.infer<typeof poiInputSchema>;

export const saveMapSchema = z.object({
  houses: z.array(houseInputSchema).max(500),
  pois: z.array(poiInputSchema).max(200).default([]),
});

// ---------- Rezerwacje (REQ-RES-*) ----------

export const reserveSchema = z.object({
  houseId: z.string().min(1),
  notes: optionalText(500),
  acceptTerms: z.literal(true, { error: "Musisz zaakceptować regulamin wydarzenia" }),
});

// ---------- Auta, kategorie ----------

const optionalInt = (min: number, max: number) =>
  z
    .union([z.literal(""), z.coerce.number().int().min(min).max(max)])
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v));

export const carFormSchema = z.object({
  name: z.string().trim().min(1, { error: "Podaj nazwę auta" }).max(120),
  startNumber: optionalInt(0, 99999),
  ownerName: optionalText(120),
  ownerUserId: optionalText(40),
  year: optionalInt(1885, 2100),
  description: optionalText(5000),
  visible: z.boolean(),
});

/** REQ-CAR-008, REQ-CAR-010: dane auta edytowalne przez uczestnika. */
export const myCarFormSchema = carFormSchema.pick({ name: true, year: true, description: true });

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, { error: "Podaj nazwę kategorii" }).max(80),
  description: optionalText(1000),
  icon: optionalText(16),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
});

/** Pierwszy komunikat błędu walidacji per pole. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
