import { describe, expect, it } from "vitest";
import {
  getSimpleAuthUser,
  isValidSimpleAuth,
  isValidSimpleAuthToken,
} from "../lib/auth/simple-auth";

// Defaults used when env vars are not set
const DEFAULT_EMAIL = "preview@example.com";
const DEFAULT_PASSWORD = "change-me-in-env";
const DEFAULT_TOKEN = "change-me-in-env-token";

describe("isValidSimpleAuth", () => {
  it("accepts correct credentials", () => {
    expect(isValidSimpleAuth(DEFAULT_EMAIL, DEFAULT_PASSWORD)).toBe(true);
  });

  it("trims and lowercases email", () => {
    expect(isValidSimpleAuth("  Preview@Example.COM  ", DEFAULT_PASSWORD)).toBe(
      true,
    );
  });

  it("rejects wrong password", () => {
    expect(isValidSimpleAuth(DEFAULT_EMAIL, "wrong-password")).toBe(false);
  });

  it("rejects wrong email", () => {
    expect(isValidSimpleAuth("other@example.com", DEFAULT_PASSWORD)).toBe(
      false,
    );
  });

  it("rejects empty credentials", () => {
    expect(isValidSimpleAuth("", "")).toBe(false);
  });
});

describe("isValidSimpleAuthToken", () => {
  it("accepts correct token", () => {
    expect(isValidSimpleAuthToken(DEFAULT_TOKEN)).toBe(true);
  });

  it("rejects wrong token", () => {
    expect(isValidSimpleAuthToken("wrong-token")).toBe(false);
  });

  it("rejects null", () => {
    expect(isValidSimpleAuthToken(null)).toBe(false);
  });

  it("rejects undefined", () => {
    expect(isValidSimpleAuthToken(undefined)).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isValidSimpleAuthToken("")).toBe(false);
  });
});

describe("getSimpleAuthUser", () => {
  it("returns expected shape", () => {
    const user = getSimpleAuthUser();
    expect(user.id).toBe("simple-auth-default");
    expect(user.email).toBe(DEFAULT_EMAIL);
    expect(user.name).toBe("Admin");
    expect(user.emailVerified).toBe(true);
    expect(user.role).toBe("admin");
    expect(user.image).toBeNull();
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });
});
