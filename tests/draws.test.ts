import { describe, expect, it } from "@jest/globals";
import { publishedDrawSchema } from "../lib/draws";

describe("published draw contract", () => {
  it("parses the backend's public draw payload", () => {
    expect(publishedDrawSchema.parse({
      status: "in_progress",
      version: 3,
      name: "Men's Singles",
      winner: null,
      competition: {},
      slots: [{ number: 1, name: "Player A", seed: 1 }],
      matches: [{
        number: 1,
        round: "Final",
        status: "completed",
        table_number: 2,
        participants: ["Player A", "Player B"],
        scores: [3, 1],
      }],
    })).toMatchObject({
      status: "in_progress",
      slots: [{ name: "Player A" }],
      matches: [{ round: "Final", scores: [3, 1] }],
    });
  });

  it("rejects unpublished or malformed draw data", () => {
    expect(() => publishedDrawSchema.parse({
      status: "draft",
      version: 0,
      name: "Draw",
      winner: null,
      slots: [],
      matches: [],
    })).toThrow();
  });
});
