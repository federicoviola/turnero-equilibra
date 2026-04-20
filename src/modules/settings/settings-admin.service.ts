import { AuditActorType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { createAuditLog } from "@/modules/audit-logs/audit-log.service";
import {
  createBlockedTimeSchema,
  updateAvailabilityRuleSchema,
  updateProfessionalSchema,
  updateProfessionalServicesSchema
} from "./settings.schemas";

export async function updateProfessional(professionalId: string, input: unknown) {
  const payload = updateProfessionalSchema.parse(input);

  const professional = await prisma.professional.update({
    where: { id: professionalId },
    data: {
      firstName: payload.firstName,
      lastName: payload.lastName,
      displayName: payload.displayName,
      specialty: payload.specialty || null,
      email: payload.email,
      whatsappPhone: payload.whatsappPhone,
      timezone: payload.timezone,
      isActive: payload.isActive,
      bufferBeforeMinutes: payload.bufferBeforeMinutes,
      bufferAfterMinutes: payload.bufferAfterMinutes
    }
  });

  await createAuditLog({
    actorType: AuditActorType.USER,
    action: "professional.updated",
    entityType: "Professional",
    entityId: professional.id,
    changes: payload
  });

  return professional;
}

export async function updateProfessionalServices(professionalId: string, input: unknown) {
  const payload = updateProfessionalServicesSchema.parse(input);

  const existing = await prisma.professionalService.findMany({
    where: { professionalId },
    select: { id: true, serviceId: true }
  });

  const existingIds = new Set(existing.map((entry) => entry.serviceId));
  const incomingIds = new Set(payload.serviceIds);

  await prisma.$transaction([
    prisma.professionalService.deleteMany({
      where: {
        professionalId,
        serviceId: {
          notIn: [...incomingIds]
        }
      }
    }),
    ...payload.serviceIds
      .filter((serviceId) => !existingIds.has(serviceId))
      .map((serviceId) =>
        prisma.professionalService.create({
          data: {
            professionalId,
            serviceId
          }
        })
      )
  ]);

  await createAuditLog({
    actorType: AuditActorType.USER,
    action: "professional.services.updated",
    entityType: "Professional",
    entityId: professionalId,
    changes: {
      serviceIds: payload.serviceIds
    }
  });
}

export async function updateAvailabilityRule(ruleId: string, input: unknown) {
  const payload = updateAvailabilityRuleSchema.parse(input);

  const rule = await prisma.availabilityRule.update({
    where: { id: ruleId },
    data: payload
  });

  await createAuditLog({
    actorType: AuditActorType.USER,
    action: "availability_rule.updated",
    entityType: "AvailabilityRule",
    entityId: rule.id,
    changes: payload
  });

  return rule;
}

export async function createBlockedTime(professionalId: string, input: unknown) {
  const payload = createBlockedTimeSchema.parse(input);

  const blockedTime = await prisma.blockedTime.create({
    data: {
      professionalId,
      title: payload.title,
      reason: payload.reason || null,
      startAt: payload.startAt,
      endAt: payload.endAt
    }
  });

  await createAuditLog({
    actorType: AuditActorType.USER,
    action: "blocked_time.created",
    entityType: "BlockedTime",
    entityId: blockedTime.id,
    changes: {
      title: payload.title,
      startAt: payload.startAt.toISOString(),
      endAt: payload.endAt.toISOString()
    }
  });

  return blockedTime;
}

export async function deleteBlockedTime(blockedTimeId: string) {
  const blockedTime = await prisma.blockedTime.delete({
    where: { id: blockedTimeId }
  });

  await createAuditLog({
    actorType: AuditActorType.USER,
    action: "blocked_time.deleted",
    entityType: "BlockedTime",
    entityId: blockedTime.id,
    changes: {
      title: blockedTime.title,
      startAt: blockedTime.startAt.toISOString(),
      endAt: blockedTime.endAt.toISOString()
    }
  });

  return blockedTime;
}
