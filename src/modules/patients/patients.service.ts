import { prisma } from "@/lib/db/prisma";

export type UpsertPatientInput = {
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
  whatsappPhone: string;
};

export async function upsertPatient(input: UpsertPatientInput) {
  return prisma.patient.upsert({
    where: { phone: input.phone },
    update: {
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      whatsappPhone: input.whatsappPhone
    },
    create: input
  });
}
