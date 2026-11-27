import { beforeEach, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { resetDb, makeUser, TEST_PASSWORD } from "./helpers";
import {
  adminResetPassword,
  authenticate,
  changePassword,
  ensureAdmin,
  registerUser,
  setUserRole,
  updateProfile,
} from "@/domain/users";
import { createSession, validateSessionToken, deleteSessionByToken, SESSION_TTL_MS } from "@/server/auth/sessions";
import { registerSchema } from "@/lib/validation";
import { requireAdminPolicy } from "@/domain/policies";

const base = { password: "Mocne-haslo-42", firstName: undefined, lastName: undefined, phone: undefined };

beforeEach(resetDb);

describe("rejestracja", () => {
  test("AC-AUTH-001 / REQ-AUTH-001: rejestracja tworzy konto PARTICIPANT bez e-maili", async () => {
    const u = await registerUser(db, { ...base, email: "bambo@example.com", nickname: "Bambo" });
    expect(u.role).toBe("PARTICIPANT");
    expect(u.termsAcceptedAt).not.toBeNull();
    expect(await db.outboxEmail.count()).toBe(0);
    const { token } = await createSession(db, u.id);
    expect((await validateSessionToken(db, token))?.userId).toBe(u.id);
  });

  test("AC-AUTH-002 / REQ-AUTH-003: nick unikalny bez względu na wielkość liter", async () => {
    await registerUser(db, { ...base, email: "a@example.com", nickname: "Bambo" });
    await expect(registerUser(db, { ...base, email: "b@example.com", nickname: "bambo" })).rejects.toMatchObject({
      code: "NicknameTaken",
    });
  });

  test("REQ-AUTH-003: indeks w bazie blokuje duplikat nicku case-insensitive", async () => {
    await makeUser({ nickname: "Kizior" });
    await expect(makeUser({ nickname: "KIZIOR" })).rejects.toThrow();
  });

  test("AC-AUTH-003 / REQ-AUTH-002: e-mail znormalizowany i unikalny", async () => {
    await registerUser(db, { ...base, email: "jan@example.com", nickname: "Jan" });
    const parsed = registerSchema.parse({
      email: " Jan@Example.com ",
      nickname: "Jan2",
      password: base.password,
      passwordRepeat: base.password,
      acceptTerms: true,
    });
    expect(parsed.email).toBe("jan@example.com");
    await expect(registerUser(db, { ...base, email: parsed.email, nickname: "Jan2" })).rejects.toMatchObject({
      code: "EmailTaken",
    });
  });

  test("AC-AUTH-004 / REQ-AUTH-004: popularne hasła odrzucone", async () => {
    for (const pw of ["12345678", "password", "Password"]) {
      await expect(
        registerUser(db, { ...base, password: pw, email: `${pw}@example.com`, nickname: `N${pw}`.slice(0, 20) }),
      ).rejects.toMatchObject({ code: "WeakPassword" });
    }
  });

  test("REQ-AUTH-004: hasło hashowane argon2id", async () => {
    const u = await registerUser(db, { ...base, email: "h@example.com", nickname: "Hasz" });
    expect(u.passwordHash.startsWith("$argon2id$")).toBe(true);
  });

  test("REQ-AUTH-003: zakazane nicki", async () => {
    await expect(registerUser(db, { ...base, email: "x@example.com", nickname: "Admin" })).rejects.toMatchObject({
      code: "NicknameForbidden",
    });
  });
});

describe("logowanie", () => {
  test("AC-AUTH-005 / REQ-AUTH-005: ten sam błąd dla złego hasła i nieistniejącego konta", async () => {
    const u = await makeUser({ email: "ok@example.com" });
    const e1 = await authenticate(db, "ok@example.com", "zle-haslo", "1.1.1.1").catch((e) => e);
    const e2 = await authenticate(db, "nie-ma@example.com", "zle-haslo", "1.1.1.1").catch((e) => e);
    expect(e1.code).toBe("InvalidCredentials");
    expect(e2.code).toBe("InvalidCredentials");
    expect((await authenticate(db, " OK@example.com", TEST_PASSWORD, "1.1.1.1")).id).toBe(u.id);
  });

  test("AC-AUTH-007 / REQ-AUTH-010: po 10 nieudanych próbach blokada nawet przy poprawnym haśle", async () => {
    await makeUser({ email: "rl@example.com" });
    for (let i = 0; i < 10; i++) {
      await expect(authenticate(db, "rl@example.com", "zle", `10.0.0.${i}`)).rejects.toMatchObject({
        code: "InvalidCredentials",
      });
    }
    await expect(authenticate(db, "rl@example.com", TEST_PASSWORD, "10.0.1.1")).rejects.toMatchObject({
      code: "RateLimited",
    });
    // po 15 minutach blokada mija
    const later = new Date(Date.now() + 16 * 60_000);
    expect((await authenticate(db, "rl@example.com", TEST_PASSWORD, "10.0.1.1", later)).email).toBe("rl@example.com");
  });

  test("REQ-AUTH-010: limit 30 nieudanych na IP", async () => {
    for (let i = 0; i < 30; i++) {
      await authenticate(db, `x${i}@example.com`, "zle", "9.9.9.9").catch(() => {});
    }
    await makeUser({ email: "ip@example.com" });
    await expect(authenticate(db, "ip@example.com", TEST_PASSWORD, "9.9.9.9")).rejects.toMatchObject({
      code: "RateLimited",
    });
  });
});

describe("sesje i hasła", () => {
  test("REQ-AUTH-011: sesja wygasa po 60 dniach; wylogowanie usuwa sesję", async () => {
    const u = await makeUser();
    const { token, session } = await createSession(db, u.id);
    expect(session.tokenHash).not.toBe(token);
    expect(await validateSessionToken(db, token, new Date(Date.now() + SESSION_TTL_MS + 1000))).toBeNull();
    const { token: t2 } = await createSession(db, u.id);
    await deleteSessionByToken(db, t2);
    expect(await validateSessionToken(db, t2)).toBeNull();
  });

  test("AC-AUTH-009 / REQ-AUTH-011: zmiana hasła wylogowuje inne sesje", async () => {
    const u = await makeUser();
    const phone = await createSession(db, u.id);
    const laptop = await createSession(db, u.id);
    await changePassword(db, u.id, { currentPassword: TEST_PASSWORD, newPassword: "Nowe-haslo-777" }, laptop.session.id);
    expect(await validateSessionToken(db, phone.token)).toBeNull();
    expect(await validateSessionToken(db, laptop.token)).not.toBeNull();
  });

  test("REQ-AUTH-006: zmiana hasła wymaga obecnego hasła", async () => {
    const u = await makeUser();
    await expect(changePassword(db, u.id, { currentPassword: "zle", newPassword: "Nowe-haslo-777" })).rejects.toMatchObject({
      code: "InvalidCredentials",
    });
  });

  test("REQ-AUTH-006: zmiana nicku z zachowaniem unikalności", async () => {
    await makeUser({ nickname: "Zajety" });
    const u = await makeUser({ nickname: "Wolny" });
    await expect(updateProfile(db, u.id, { nickname: "zajety" })).rejects.toMatchObject({ code: "NicknameTaken" });
    expect((await updateProfile(db, u.id, { nickname: "wolny", phone: "+48 600 100 200" }))?.nickname).toBe("wolny");
  });

  test("AC-AUTH-006 / REQ-AUTH-007: reset przez admina wymusza zmianę hasła", async () => {
    const u = await makeUser();
    const s = await createSession(db, u.id);
    const temp = await adminResetPassword(db, u.id);
    expect(await validateSessionToken(db, s.token)).toBeNull();
    const logged = await authenticate(db, u.email, temp, "2.2.2.2");
    expect(logged.mustChangePassword).toBe(true);
    expect(() => requireAdminPolicy({ ...logged })).toThrow();
    await changePassword(db, u.id, { newPassword: "Calkiem-nowe-99" });
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).mustChangePassword).toBe(false);
  });
});

describe("role", () => {
  test("REQ-AUTH-008: admin nie może odebrać roli sam sobie", async () => {
    const a = await makeUser({ role: "ADMIN" });
    await expect(setUserRole(db, a.id, a.id, "PARTICIPANT")).rejects.toMatchObject({ code: "CannotRemoveOwnAdmin" });
    const p = await makeUser();
    await setUserRole(db, a.id, p.id, "ADMIN");
    await setUserRole(db, a.id, p.id, "PARTICIPANT");
    expect((await db.user.findUniqueOrThrow({ where: { id: p.id } })).role).toBe("PARTICIPANT");
  });

  test("REQ-AUTH-008: bootstrap admina z env jest idempotentny", async () => {
    const r1 = await ensureAdmin(db, { email: "Boss@ozc.local", password: "Admin-haslo-1", nickname: "Organizator" });
    const r2 = await ensureAdmin(db, { email: "boss@ozc.local", password: "inne", nickname: "Organizator" });
    expect(r1.created).toBe(true);
    expect(r2.created).toBe(false);
    expect(await db.user.count({ where: { role: "ADMIN" } })).toBe(1);
  });

  test("AC-AUTH-008 / REQ-AUTH-009: uczestnik nie przechodzi polityki admina", () => {
    expect(() =>
      requireAdminPolicy({ id: "x", role: "PARTICIPANT", nickname: "n", email: "e", mustChangePassword: false }),
    ).toThrow("Forbidden");
  });
});
