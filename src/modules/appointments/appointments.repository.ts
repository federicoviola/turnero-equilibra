import { prisma } from "@/lib/db/prisma";

export async function listAppointments(filters?: {
  professionalId?: string;
  status?: string;
  startsAtFrom?: Date;
  startsAtTo?: Date;
}) {
  return prisma.appointment.findMany({
    where: {
      professionalId: filters?.professionalId,
      status: filters?.status as never,
      startsAt:
        filters?.startsAtFrom || filters?.startsAtTo
          ? {
              gte: filters?.startsAtFrom,
              lte: filters?.startsAtTo
            }
          : undefined
    },
    include: {
      patient: true,
      professional: true,
      service: true,
      notifications: {
        orderBy: { createdAt: "desc" },
        take: 5
      }
    },
    orderBy: { startsAt: "asc" }
  });
}
