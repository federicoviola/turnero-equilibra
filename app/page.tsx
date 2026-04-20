import { format, isSameDay, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { PageShell } from "@/components/page-shell";
import { InfoCard } from "@/components/cards";
import { listProfessionals } from "@/modules/professionals/professionals.repository";
import { getProfessionalServicesLabel } from "@/modules/professionals/professionals.presentation";
import { listAppointments } from "@/modules/appointments/appointments.repository";
import { listUpcomingExternalAgendaItems } from "@/modules/calendar-integration/calendar-read-models";
import { reconcileGoogleCalendarAppointments } from "@/modules/calendar-integration/calendar-sync.service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const now = new Date();
  const todayStart = startOfDay(now);
  await reconcileGoogleCalendarAppointments().catch(() => undefined);
  const [professionals, appointments, externalAgendaItems] = await Promise.all([
    listProfessionals(),
    listAppointments({ startsAtFrom: todayStart }),
    listUpcomingExternalAgendaItems({ maxResultsPerProfessional: 5 })
  ]);

  const upcomingAgendaItems = [
    ...appointments.map((appointment) => ({
      id: appointment.id,
      patientName: `${appointment.patient.firstName} ${appointment.patient.lastName}`,
      professionalName: appointment.professional.displayName,
      serviceName: appointment.service.name,
      startsAt: appointment.startsAt,
      source: "local" as const
    })),
    ...externalAgendaItems.map((item) => ({
      id: item.id,
      patientName: item.title,
      professionalName: item.professionalName,
      serviceName: "Evento externo de Google Calendar",
      startsAt: item.startsAt,
      source: "google" as const
    }))
  ].sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime());

  const todayAgendaItems = upcomingAgendaItems.filter((item) => isSameDay(item.startsAt, now));
  const nextAgendaItems = upcomingAgendaItems.slice(0, 8);
  const connectedProfessionals = professionals.filter((professional) =>
    professional.calendarConnections.some((connection) => connection.status === "CONNECTED")
  ).length;
  const localAppointmentsToday = appointments.filter((appointment) => isSameDay(appointment.startsAt, now)).length;

  return (
    <PageShell
      title="Agenda de Equilibra"
      subtitle="Resumen operativo del día y próximos movimientos de agenda."
    >
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-[1.75rem] border border-[color:var(--brand-line)] bg-white/88 p-5">
          <p className="text-xs uppercase tracking-[0.3em] text-[color:var(--brand-olive)]">Hoy</p>
          <p className="mt-3 text-3xl font-semibold text-[color:var(--brand-gold-deep)]">{todayAgendaItems.length}</p>
          <p className="mt-1 text-sm text-[color:var(--brand-ink-soft)]">movimientos de agenda</p>
        </div>
        <div className="rounded-[1.75rem] border border-[color:var(--brand-line)] bg-white/88 p-5">
          <p className="text-xs uppercase tracking-[0.3em] text-[color:var(--brand-olive)]">Turnos</p>
          <p className="mt-3 text-3xl font-semibold text-[color:var(--brand-gold-deep)]">{localAppointmentsToday}</p>
          <p className="mt-1 text-sm text-[color:var(--brand-ink-soft)]">registrados en el sistema</p>
        </div>
        <div className="rounded-[1.75rem] border border-[color:var(--brand-line)] bg-white/88 p-5">
          <p className="text-xs uppercase tracking-[0.3em] text-[color:var(--brand-olive)]">Profesionales</p>
          <p className="mt-3 text-3xl font-semibold text-[color:var(--brand-gold-deep)]">{professionals.length}</p>
          <p className="mt-1 text-sm text-[color:var(--brand-ink-soft)]">activos en agenda</p>
        </div>
        <div className="rounded-[1.75rem] border border-[color:var(--brand-line)] bg-white/88 p-5">
          <p className="text-xs uppercase tracking-[0.3em] text-[color:var(--brand-olive)]">Google Calendar</p>
          <p className="mt-3 text-3xl font-semibold text-[color:var(--brand-gold-deep)]">{connectedProfessionals}</p>
          <p className="mt-1 text-sm text-[color:var(--brand-ink-soft)]">conectados</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <InfoCard title="Próximos movimientos">
          <div className="space-y-3">
            {nextAgendaItems.length > 0 ? (
              nextAgendaItems.map((item) => (
                <div
                  key={`${item.source}-${item.id}`}
                  className="flex items-start justify-between gap-4 rounded-3xl border border-[color:var(--brand-line)] bg-white/70 px-4 py-4"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-stone-900">{item.patientName}</p>
                    <p className="text-sm text-[color:var(--brand-ink-soft)]">
                      {item.professionalName} · {item.serviceName}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-medium text-[color:var(--brand-gold-deep)]">
                      {format(item.startsAt, "d MMM · HH:mm", { locale: es })}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.22em] text-[color:var(--brand-olive)]">
                      {item.source === "google" ? "Google Calendar" : "Turno"}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="rounded-3xl border border-dashed border-[color:var(--brand-line)] bg-white/55 px-4 py-6 text-sm text-[color:var(--brand-ink-soft)]">
                No hay actividad próxima registrada.
              </p>
            )}
          </div>
        </InfoCard>

        <InfoCard title="Equipo profesional">
          <div className="space-y-3">
            {professionals.map((professional) => (
              <div key={professional.id} className="rounded-3xl border border-[color:var(--brand-line)] bg-white/70 px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-stone-900">{professional.displayName}</p>
                    <p className="text-sm text-[color:var(--brand-ink-soft)]">
                      {getProfessionalServicesLabel(professional)}
                    </p>
                  </div>
                  <span className="rounded-full border border-[color:var(--brand-line)] px-2.5 py-1 text-xs uppercase tracking-[0.18em] text-[color:var(--brand-olive)]">
                    {professional.calendarConnections.some((connection) => connection.status === "CONNECTED")
                      ? "Google ok"
                      : "Sin conexión"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </InfoCard>
      </div>
    </PageShell>
  );
}
