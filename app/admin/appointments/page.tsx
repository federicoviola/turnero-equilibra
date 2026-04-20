import { format } from "date-fns";
import { es } from "date-fns/locale";
import { PageShell } from "@/components/page-shell";
import { InfoCard } from "@/components/cards";
import { AdminAppointmentsTable } from "@/components/admin-appointments-table";
import { getAdminDashboardData } from "@/modules/admin-dashboard/admin-dashboard.service";
import {
  formatWhatsappRecipientAddress,
  translateNotificationRecipientType,
  translateNotificationType
} from "@/modules/whatsapp-notifications/whatsapp.presentation";

export const dynamic = "force-dynamic";

export default async function AdminAppointmentsPage() {
  const data = await getAdminDashboardData();

  return (
    <PageShell
      title="Panel de administración"
      subtitle="Vista operativa para turnos, filtros por estado, creación manual, notificaciones y futuros flujos de soporte centrados en auditoría."
    >
      <div className="grid gap-6 xl:grid-cols-[1.4fr_0.9fr]">
        <InfoCard title="Turnos" description="Turnos actuales con detalle de profesional, paciente y estado.">
          <AdminAppointmentsTable
            appointments={data.appointments.map((appointment) => ({
              id: appointment.id,
              startsAt: appointment.startsAt.toISOString(),
              status: appointment.status,
              professional: {
                displayName: appointment.professional.displayName
              },
              patient: {
                firstName: appointment.patient.firstName,
                lastName: appointment.patient.lastName
              },
              service: {
                name: appointment.service.name
              }
            }))}
          />
        </InfoCard>

        <div className="space-y-6">
          <InfoCard title="Carga manual de turnos" description="Próximo paso: convertir esto en un flujo seguro de mutaciones administrativas.">
            <form className="grid gap-3">
              <select className="rounded-2xl border border-slate-900/10 px-4 py-3">
                {data.professionals.map((professional) => (
                  <option key={professional.id}>{professional.displayName}</option>
                ))}
              </select>
              <select className="rounded-2xl border border-slate-900/10 px-4 py-3">
                {data.services.map((service) => (
                  <option key={service.id}>{service.name}</option>
                ))}
              </select>
              <input type="datetime-local" className="rounded-2xl border border-slate-900/10 px-4 py-3" />
              <button type="button" className="rounded-full bg-slate-900 px-4 py-3 text-sm text-white">
                Crear manualmente
              </button>
            </form>
          </InfoCard>

          <InfoCard title="Registro de notificaciones" description="Cada fila representa un envío real de WhatsApp asociado a un turno concreto. Un mismo profesional puede aparecer varias veces si recibió varias confirmaciones de turnos distintos.">
            <div className="space-y-3">
              {data.notificationLogs.map((log) => (
                <div key={log.id} className="rounded-3xl border border-slate-900/10 p-4">
                  <p className="text-sm font-medium">
                    {translateNotificationType(log.type)} · {translateNotificationRecipientType(log.recipientType)}
                  </p>
                  <p className="text-sm text-slate-600">
                    {formatWhatsappRecipientAddress(log.recipientAddress)}
                  </p>
                  {log.appointment ? (
                    <>
                      <p className="mt-2 text-sm text-slate-600">
                        Turno de {log.appointment.patient.firstName} {log.appointment.patient.lastName} con{" "}
                        {log.appointment.professional.displayName}
                      </p>
                      <p className="text-sm text-slate-600">
                        {log.appointment.service.name} · {format(log.appointment.startsAt, "PPP p", { locale: es })}
                      </p>
                    </>
                  ) : null}
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-xs uppercase tracking-wide text-slate-500">{log.status}</p>
                    {log.sentAt ? (
                      <p className="text-xs text-slate-500">
                        {format(log.sentAt, "PPP p", { locale: es })}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </InfoCard>
        </div>
      </div>
    </PageShell>
  );
}
