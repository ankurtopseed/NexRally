import { describe, expect, it } from "@jest/globals";
import {
  calculateRegistrationTotal,
  parseCheckout,
  parsePaymentSubmission,
  parsePendingPayment,
} from "../lib/registration";
import { TournamentCategory } from "../lib/types";

const category = (id: number, day: number, entry_fee: number): TournamentCategory => ({
  id,
  name: `Category ${id}`,
  format: "knockout",
  team_size: null,
  entry_fee,
  day,
  players_required: 1,
});

describe("registration contracts and pricing", () => {
  it("uses the day minimum only for the first selected category ordered by day and ID", () => {
    expect(calculateRegistrationTotal([
      category(4, 2, 400),
      category(2, 1, 150),
      category(1, 1, 300),
      category(3, 2, 200),
    ], { "1": 500, "2": 0 })).toBe(1250);
  });

  it("parses free and paid checkout responses without assuming payment confirmation", () => {
    expect(parseCheckout({ confirmed: true, registration_id: 8, amount: 0 }))
      .toMatchObject({ confirmed: true, registration_id: 8 });
    expect(parseCheckout({
      confirmed: false,
      registration_id: 9,
      amount: 500,
      currency: "INR",
      event_name: "TTCL Open",
      payer: { name: "Player", email: "player@example.com", contact: "12345678" },
      payment_mode: "upi_manual",
      merchant_vpa: "ttcl@boi",
      upi_uri: "upi://pay?pa=ttcl%40boi&am=500.00",
    })).toMatchObject({ confirmed: false, registration_id: 9, amount: 500 });
  });

  it("treats a null pending response as no pending review and validates submissions", () => {
    expect(parsePendingPayment(null)).toBeNull();
    expect(parsePaymentSubmission({ submitted: true, awaiting_review: true, registration_id: 8 }))
      .toEqual({ submitted: true, awaiting_review: true, registration_id: 8 });
    expect(() => parsePaymentSubmission({ submitted: true, awaiting_review: false, registration_id: 8 })).toThrow();
  });
});
