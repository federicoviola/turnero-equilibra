import { NextResponse } from "next/server";
import { z } from "zod";
import { getAvailableTimeSlots } from "@/modules/availability/availability.service";

export const dynamic = "force-dynamic";

const availabilityQuerySchema = z.object({
  professionalId: z.string().min(1),
  serviceId: z.string().min(1),
  date: z.string().date()
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = availabilityQuerySchema.parse({
    professionalId: searchParams.get("professionalId"),
    serviceId: searchParams.get("serviceId"),
    date: searchParams.get("date")
  });

  const slots = await getAvailableTimeSlots({
    professionalId: query.professionalId,
    serviceId: query.serviceId,
    date: new Date(`${query.date}T00:00:00`)
  });

  return NextResponse.json({
    success: true,
    slots: slots.map((slot) => ({
      startsAt: slot.startsAt.toISOString(),
      endsAt: slot.endsAt.toISOString(),
      isAvailable: slot.isAvailable,
      reason: slot.reason
    }))
  });
}
