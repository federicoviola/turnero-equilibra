import { PageShell } from "@/components/page-shell";
import { ProfessionalDashboard } from "@/components/professional-dashboard";
import { listProfessionals } from "@/modules/professionals/professionals.repository";
import { getProfessionalServicesLabel } from "@/modules/professionals/professionals.presentation";
import { listAppointments } from "@/modules/appointments/appointments.repository";
import { listUpcomingExternalAgendaItems } from "@/modules/calendar-integration/calendar-read-models";
import { reconcileGoogleCalendarAppointments } from "@/modules/calendar-integration/calendar-sync.service";

export const dynamic = "force-dynamic";

const dayLabels = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
type AgendaEntry = {
  id: string;
  patientName: string;
  serviceName: string;
  startsAt: string;
  source: "local" | "google";
};

export default async function ProfessionalDashboardPage() {
  await reconcileGoogleCalendarAppointments().catch(() => undefined);
  const [professionals, appointments, externalAgendaItems] = await Promise.all([
    listProfessionals(),
    listAppointments(),
    listUpcomingExternalAgendaItems({ maxResultsPerProfessional: 10 })
  ]);

  const dashboardProfessionals = professionals.map((professional) => {
    const agendaEntries: AgendaEntry[] = [
      ...appointments
        .filter((appointment) => appointment.professionalId === professional.id)
        .map((appointment) => ({
          id: appointment.id,
          patientName: `${appointment.patient.firstName} ${appointment.patient.lastName}`,
          serviceName: appointment.service.name,
          startsAt: appointment.startsAt.toISOString(),
          source: "local" as const
        })),
      ...externalAgendaItems
        .filter((item) => item.professionalId === professional.id)
        .map((item) => ({
          id: item.id,
          patientName: item.title,
          serviceName: "Evento externo de Google Calendar",
          startsAt: item.startsAt.toISOString(),
          source: "google" as const
        }))
    ].sort((left, right) => new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime());

    return {
      id: professional.id,
      displayName: professional.displayName,
      serviceLabel: getProfessionalServicesLabel(professional),
      appointments: agendaEntries,
      availabilityRules: professional.availabilityRules.map((rule) => ({
        id: rule.id,
        dayLabel: dayLabels[rule.dayOfWeek] ?? `Día ${rule.dayOfWeek}`,
        startTime: rule.startTime,
        endTime: rule.endTime
      })),
      blockedTimes: professional.blockedTimes.map((blockedTime) => ({
        id: blockedTime.id,
        title: blockedTime.title,
        startsAt: blockedTime.startAt.toISOString()
      }))
    };
  });

  return (
    <PageShell
      title="Panel profesional"
      subtitle="Vista interna para revisar la agenda de cada profesional desde un selector único y claro."
    >
      <ProfessionalDashboard professionals={dashboardProfessionals} />
    </PageShell>
  );
}
