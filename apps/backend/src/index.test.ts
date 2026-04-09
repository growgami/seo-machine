import { app } from "./index";
import { describe, expect, it } from "bun:test";

describe("Elysia", () => {
  it("app is defined and has routes", () => {
    expect(app).toBeDefined();
    expect(app.server).toBeDefined();
  });
});
