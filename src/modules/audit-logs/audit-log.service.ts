import { AuditActorType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function createAuditLog(args: {
  appointmentId?: string;
  actorType: AuditActorType;
  actorId?: string;
  action: string;
  entityType: string;
  entityId: string;
  changes?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}) {
  return prisma.auditLog.create({
    data: {
      appointmentId: args.appointmentId,
      actorType: args.actorType,
      actorId: args.actorId,
      action: args.action,
      entityType: args.entityType,
      entityId: args.entityId,
      changes: args.changes as Prisma.InputJsonValue | undefined,
      metadata: args.metadata as Prisma.InputJsonValue | undefined
    }
  });
}
