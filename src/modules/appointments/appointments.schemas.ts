import { z } from "zod";

export const bookingRequestSchema = z.object({
  professionalId: z.string().min(1),
  serviceId: z.string().min(1),
  date: z.string().date(),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  patient: z.object({
    firstName: z.string().min(2),
    lastName: z.string().min(2),
    email: z.string().email().optional().or(z.literal("")),
    phone: z.string().min(8),
    whatsappPhone: z.string().min(8)
  }),
  notes: z.string().max(1000).optional()
});

export type BookingRequestInput = z.infer<typeof bookingRequestSchema>;
