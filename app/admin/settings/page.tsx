import { PageShell } from "@/components/page-shell";
import { InfoCard } from "@/components/cards";
import { AdminProfessionalsSettings } from "@/components/admin-professionals-settings";
import { getSettingsData } from "@/modules/settings/settings.service";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const data = await getSettingsData();

  return (
    <PageShell
      title="Configuración"
      subtitle="Configuración centralizada de profesionales, servicios, políticas de reserva y preparación de políticas de pago."
    >
      <div className="grid gap-6">
        <InfoCard title="Edición de profesionales" description="Como admin podés editar datos básicos, activar o desactivar profesionales, asignar servicios, ajustar buffers, actualizar disponibilidad semanal y cargar bloqueos horarios.">
          <AdminProfessionalsSettings
            professionals={data.professionals.map((professional) => ({
              id: professional.id,
              slug: professional.slug,
              firstName: professional.firstName,
              lastName: professional.lastName,
              displayName: professional.displayName,
              specialty: professional.specialty,
              whatsappPhone: professional.whatsappPhone,
              email: professional.email,
              timezone: professional.timezone,
              isActive: professional.isActive,
              bufferBeforeMinutes: professional.bufferBeforeMinutes,
              bufferAfterMinutes: professional.bufferAfterMinutes,
              services: professional.services.map((service) => ({
                serviceId: service.serviceId,
                service: {
                  id: service.service.id,
                  name: service.service.name
                }
              })),
              availabilityRules: professional.availabilityRules.map((rule) => ({
                id: rule.id,
                dayOfWeek: rule.dayOfWeek,
                startTime: rule.startTime,
                endTime: rule.endTime,
                slotIntervalMinutes: rule.slotIntervalMinutes,
                isActive: rule.isActive
              })),
              blockedTimes: professional.blockedTimes.map((blockedTime) => ({
                id: blockedTime.id,
                title: blockedTime.title,
                reason: blockedTime.reason,
                startAt: blockedTime.startAt.toISOString(),
                endAt: blockedTime.endAt.toISOString()
              })),
              calendarConnections: professional.calendarConnections.map((connection) => ({
                provider: connection.provider,
                status: connection.status,
                externalAccountEmail: connection.externalAccountEmail,
                externalCalendarId: connection.externalCalendarId
              }))
            }))}
            services={data.services.map((service) => ({
              id: service.id,
              name: service.name
            }))}
          />
        </InfoCard>

        <div className="grid gap-6 lg:grid-cols-2">
          <InfoCard title="Servicios" description="Los servicios se vinculan con profesionales mediante un modelo relacional dedicado.">
            <div className="space-y-3">
              {data.services.map((service) => (
                <div key={service.id} className="rounded-3xl border border-slate-900/10 p-4">
                  <p className="font-medium">{service.name}</p>
                  <p className="text-sm text-slate-600">{service.durationMinutes} minutos</p>
                </div>
              ))}
            </div>
          </InfoCard>

          <InfoCard title="Políticas" description="Las reglas genéricas de reserva y pago reemplazan condicionales aislados.">
            <div className="space-y-3">
              {data.bookingPolicies.map((policy) => (
                <div key={policy.id} className="rounded-3xl border border-slate-900/10 p-4">
                  <p className="font-medium">{policy.name}</p>
                  <p className="text-sm text-slate-600">
                    Reserva · {policy.professional?.displayName ?? "Todos los profesionales"} · {policy.service?.name ?? "Todos los servicios"}
                  </p>
                </div>
              ))}
              {data.paymentPolicies.map((policy) => (
                <div key={policy.id} className="rounded-3xl border border-amber-300/60 bg-amber-50 p-4">
                  <p className="font-medium">{policy.name}</p>
                  <p className="text-sm text-slate-600">
                    Pago · {policy.advancePercentage}% de seña · {policy.professional?.displayName ?? "Todos los profesionales"}
                  </p>
                </div>
              ))}
            </div>
          </InfoCard>
        </div>
      </div>
    </PageShell>
  );
}
