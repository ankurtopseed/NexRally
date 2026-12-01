import { z } from "zod";

const scoreSchema = z.union([z.number(), z.string(), z.null()]);

export const publishedDrawSchema = z.object({
  status: z.enum(["published", "in_progress", "completed"]),
  version: z.number().int().positive(),
  name: z.string(),
  winner: z.string().nullable(),
  slots: z.array(z.object({
    number: z.number().int(),
    name: z.string(),
    seed: z.union([z.number().int(), z.string(), z.null()]),
  })),
  matches: z.array(z.object({
    number: z.number().int(),
    round: z.string(),
    status: z.string(),
    table_number: z.number().int().nullable(),
    participants: z.tuple([z.string().nullable(), z.string().nullable()]),
    scores: z.tuple([scoreSchema, scoreSchema]),
  })),
});

export type PublishedDraw = z.infer<typeof publishedDrawSchema>;
