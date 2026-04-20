import { listAppointments } from "@/modules/appointments/appointments.repository";
import { listProfessionals } from "@/modules/professionals/professionals.repository";
import { listServices } from "@/modules/services/services.repository";
import { reconcileGoogleCalendarAppointments } from "@/modules/calendar-integration/calendar-sync.service";
import { prisma } from "@/lib/db/prisma";

export async function getAdminDashboardData() {
  await reconcileGoogleCalendarAppointments().catch(() => undefined);

  const [appointments, professionals, services, bookingPolicies, notificationLogs] = await Promise.all([
    listAppointments(),
    listProfessionals(),
    listServices(),
    prisma.bookingPolicy.findMany({
      include: {
        professional: true,
        service: true
      },
      orderBy: { createdAt: "desc" }
    }),
    prisma.notificationLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        appointment: {
          include: {
            patient: true,
            professional: true,
            service: true
          }
        }
      }
    })
  ]);

  return {
    appointments,
    professionals,
    services,
    bookingPolicies,
    notificationLogs
  };
}
