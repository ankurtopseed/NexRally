import { z } from "zod";
import { TournamentCategory } from "@/lib/types";

const checkoutSchema = z.discriminatedUnion("confirmed", [
  z.object({
    confirmed: z.literal(true),
    registration_id: z.number().int().positive(),
    amount: z.number().nonnegative(),
  }),
  z.object({
    confirmed: z.literal(false),
    registration_id: z.number().int().positive(),
    amount: z.number().positive(),
    currency: z.literal("INR"),
    event_name: z.string(),
    payer: z.object({ name: z.string(), email: z.email(), contact: z.string() }),
    payment_mode: z.literal("upi_manual"),
    merchant_vpa: z.string().min(1),
    upi_uri: z.string().min(1),
  }),
]);

const pendingPaymentSchema = z.object({
  registration_id: z.number().int().positive(),
  amount: z.number().positive(),
  payment_reference: z.string(),
  awaiting_review: z.literal(true),
});

const myRegistrationSchema = z.object({
  id: z.number().int().positive(),
  event_id: z.number().int().positive(),
  event_name: z.string(),
  category_id: z.number().int().positive(),
  category_name: z.string(),
  team_name: z.string().nullable(),
  paid_by_you: z.boolean(),
  members: z.array(z.object({
    name: z.string(),
    is_captain: z.boolean(),
    is_you: z.boolean(),
  })),
});

const myTicketSchema = z.object({
  id: z.number().int().positive(),
  event_id: z.number().int().positive(),
  event_name: z.string(),
  event_starts_at: z.string(),
  name: z.string(),
  checked_in: z.boolean(),
  coupon_redeemed: z.boolean(),
  ticket_qr_code: z.string().min(1),
  coupon_qr_code: z.string().min(1).nullable(),
});

const paymentSubmissionSchema = z.object({
  submitted: z.literal(true),
  awaiting_review: z.literal(true),
  registration_id: z.number().int().positive(),
});

export type RegistrationCheckout = z.infer<typeof checkoutSchema>;
export type PendingPayment = z.infer<typeof pendingPaymentSchema>;
export type MyRegistration = z.infer<typeof myRegistrationSchema>;
export type MyTicket = z.infer<typeof myTicketSchema>;

export function parseCheckout(value: unknown): RegistrationCheckout {
  return checkoutSchema.parse(value);
}

export function parsePendingPayment(value: unknown): PendingPayment | null {
  return value === null ? null : pendingPaymentSchema.parse(value);
}

export function parseMyRegistrations(value: unknown): MyRegistration[] {
  return z.array(myRegistrationSchema).parse(value);
}

export function parseMyTickets(value: unknown): MyTicket[] {
  return z.array(myTicketSchema).parse(value);
}

export function parsePaymentSubmission(value: unknown): { registration_id: number } {
  return paymentSubmissionSchema.parse(value);
}

export function calculateRegistrationTotal(
  categories: TournamentCategory[],
  dayMinimumFees: Record<string, number>,
): number {
  const seenDays = new Set<number>();
  return [...categories]
    .sort((first, second) => first.day - second.day || first.id - second.id)
    .reduce((total, category) => {
      const minimum = dayMinimumFees[String(category.day)] ?? 0;
      const fee = minimum > 0 && !seenDays.has(category.day) ? minimum : category.entry_fee;
      seenDays.add(category.day);
      return total + fee;
    }, 0);
}
