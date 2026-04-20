import { prisma } from "@/lib/db/prisma";

export async function listProfessionals() {
  return prisma.professional.findMany({
    where: { isActive: true },
    include: {
      services: {
        where: { isActive: true },
        include: {
          service: true
        }
      },
      calendarConnections: true,
      availabilityRules: {
        where: { isActive: true },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }]
      },
      blockedTimes: {
        where: {
          endAt: {
            gte: new Date()
          }
        },
        orderBy: { startAt: "asc" },
        take: 10
      }
    },
    orderBy: { displayName: "asc" }
  });
}

export async function getProfessionalById(professionalId: string) {
  return prisma.professional.findUnique({
    where: { id: professionalId },
    include: {
      services: {
        where: { isActive: true },
        include: { service: true }
      },
      availabilityRules: {
        where: { isActive: true },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }]
      },
      blockedTimes: {
        where: {
          endAt: {
            gte: new Date()
          }
        },
        orderBy: { startAt: "asc" }
      },
      calendarConnections: true
    }
  });
}
