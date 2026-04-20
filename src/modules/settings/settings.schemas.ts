import { z } from "zod";

export const updateProfessionalSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  displayName: z.string().min(2),
  specialty: z.string().optional(),
  email: z.string().email(),
  whatsappPhone: z.string().min(8),
  timezone: z.string().min(3),
  isActive: z.boolean(),
  bufferBeforeMinutes: z.number().int().min(0).max(180),
  bufferAfterMinutes: z.number().int().min(0).max(180)
});

export const updateProfessionalServicesSchema = z.object({
  serviceIds: z.array(z.string().min(1))
});

export const updateAvailabilityRuleSchema = z.object({
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  slotIntervalMinutes: z.number().int().min(5).max(180),
  isActive: z.boolean()
});

export const createBlockedTimeSchema = z.object({
  title: z.string().min(2),
  reason: z.string().optional(),
  startAt: z.coerce.date(),
  endAt: z.coerce.date()
}).refine((value) => value.endAt > value.startAt, {
  message: "La fecha de fin debe ser posterior al inicio.",
  path: ["endAt"]
});
