import { prisma } from "@/lib/db/prisma";

export async function listServices() {
  return prisma.service.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" }
  });
}

export async function listServicesForProfessional(professionalId: string) {
  return prisma.professionalService.findMany({
    where: { professionalId, isActive: true },
    include: {
      service: true
    },
    orderBy: {
      service: {
        name: "asc"
      }
    }
  });
}
