import { z } from "zod";

export const noteSchema = z.object({
  note: z.string().trim().min(1, "Note cannot be empty").max(5000, "Note is too long"),
  label: z.string().trim().max(24, "Label must be 24 characters or less").optional(),
  color: z
    .enum([
      "paper-1",
      "paper-2",
      "paper-3",
      "paper-4",
      "paper-5",
      "paper-6",
      "paper-7",
      "paper-8",
      "paper-9",
      "paper-10",
    ])
    .optional(),
});

export const noteEntrySchema = z
  .object({
    note: z.string().max(5000, "Note is too long").optional(),
    body: z.string().max(5000, "Note is too long").optional(),
    noteId: z.string().optional(),
    clientKey: z.string().max(200).optional(),
    title: z.string().max(200).optional().default(""),
    g: z.string().trim().min(1).max(80).optional(),
    group: z.string().trim().min(1).max(80).optional(),
    label: z.string().trim().max(24).optional(),
    tags: z
      .array(z.string().trim().min(1).max(32))
      .max(30)
      .optional()
      .default([]),
    pinned: z.boolean().optional().default(false),
    color: z
      .enum([
        "paper-1",
        "paper-2",
        "paper-3",
        "paper-4",
        "paper-5",
        "paper-6",
        "paper-7",
        "paper-8",
        "paper-9",
        "paper-10",
      ])
      .optional(),
  })
  .refine((data) => data.note !== undefined || data.body !== undefined, {
    message: "Note content is required",
  });

export const notePasswordSchema = z
  .string()
  .min(8)
  .max(12)
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S+$/,
    "Password must include uppercase and lowercase letters, a number, and a special character without spaces",
  );

export const resetPasswordSchema = z
  .string()
  .min(8)
  .max(128)
  .refine((password) => password.trim().length > 0, {
    message: "Password cannot contain only spaces",
  });

export const noteStateSchema = z.object({
  notes: z.array(
    z.object({
      id: z.union([z.string(), z.number()]).optional(),
      clientKey: z.string().max(200).optional(),
      title: z.string().max(200).optional().default(""),
      body: z.string().max(5000).optional().default(""),
      g: z.string().trim().min(1).max(80).optional().default("General"),
      tags: z.array(z.string().trim().min(1).max(32)).max(30).optional().default([]),
      pinned: z.boolean().optional().default(false),
      locked: z.boolean().optional().default(false),
      t: z.union([z.number(), z.string()]).optional(),
    }),
  ).max(500),
  groups: z.array(
    z.object({
      k: z.string().trim().min(1).max(80),
      c: z.string().max(32),
      r: z.enum(["dash", "solid", "half"]),
    }),
  ).max(50),
  deleteTokens: z.record(z.string(), z.string()).optional().default({}),
});
