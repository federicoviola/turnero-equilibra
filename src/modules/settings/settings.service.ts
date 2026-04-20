import { prisma } from "@/lib/db/prisma";

export async function getSettingsData() {
  return Promise.all([
    prisma.professional.findMany({
      include: {
        services: {
          include: { service: true }
        },
        availabilityRules: {
          orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }]
        },
        blockedTimes: {
          orderBy: { startAt: "asc" }
        },
        calendarConnections: true
      },
      orderBy: { displayName: "asc" }
    }),
    prisma.service.findMany({
      where: {
        isActive: true
      },
      orderBy: { name: "asc" }
    }),
    prisma.bookingPolicy.findMany({
      include: {
        professional: true,
        service: true
      },
      orderBy: { createdAt: "desc" }
    }),
    prisma.paymentPolicy.findMany({
      include: {
        professional: true,
        service: true
      },
      orderBy: { createdAt: "desc" }
    })
  ]).then(([professionals, services, bookingPolicies, paymentPolicies]) => ({
    professionals,
    services,
    bookingPolicies,
    paymentPolicies
  }));
}
