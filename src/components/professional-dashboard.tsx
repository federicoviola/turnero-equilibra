"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { InfoCard } from "@/components/cards";

type ProfessionalDashboardProfessional = {
  id: string;
  displayName: string;
  serviceLabel: string;
  appointments: Array<{
    id: string;
    patientName: string;
    serviceName: string;
    startsAt: string;
    source: "local" | "google";
  }>;
  availabilityRules: Array<{
    id: string;
    dayLabel: string;
    startTime: string;
    endTime: string;
  }>;
  blockedTimes: Array<{
    id: string;
    title: string;
    startsAt: string;
  }>;
};

export function ProfessionalDashboard({
  professionals
}: {
  professionals: ProfessionalDashboardProfessional[];
}) {
  const [selectedProfessionalId, setSelectedProfessionalId] = useState(
    professionals[0]?.id ?? ""
  );

  const selectedProfessional = useMemo(
    () =>
      professionals.find(
        (professional) => professional.id === selectedProfessionalId
      ) ?? professionals[0],
    [professionals, selectedProfessionalId]
  );

  if (!selectedProfessional) {
    return (
      <InfoCard
        title="Panel profesional"
        description="No hay profesionales activos para mostrar."
      >
        <p className="text-sm text-slate-600">
          Activá al menos un profesional desde Configuración.
        </p>
      </InfoCard>
    );
  }

  return (
    <div className="space-y-6">
      <InfoCard
        title="¿Para qué sirve esta pantalla?"
        description="Es una vista interna para revisar agenda, disponibilidad semanal y bloqueos de cada profesional."
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-3xl border border-[color:var(--brand-line)] bg-white/70 p-4">
              <p className="font-medium">Agenda</p>
              <p className="mt-2 text-sm text-[color:var(--brand-ink-soft)]">
                Muestra próximos turnos confirmados o pendientes.
              </p>
            </div>
            <div className="rounded-3xl border border-[color:var(--brand-line)] bg-white/70 p-4">
              <p className="font-medium">Disponibilidad</p>
              <p className="mt-2 text-sm text-[color:var(--brand-ink-soft)]">
                Resume las reglas horarias que abren la agenda online.
              </p>
            </div>
            <div className="rounded-3xl border border-[color:var(--brand-line)] bg-white/70 p-4">
              <p className="font-medium">Bloqueos</p>
              <p className="mt-2 text-sm text-[color:var(--brand-ink-soft)]">
                Identifica franjas no reservables para evitar conflictos.
              </p>
            </div>
          </div>

          <label className="grid gap-2 text-sm lg:min-w-72">
            <span className="font-medium text-[color:var(--brand-olive)]">
              Seleccionar profesional
            </span>
            <select
              value={selectedProfessionalId}
              onChange={(event) => setSelectedProfessionalId(event.target.value)}
              className="rounded-2xl border border-[color:var(--brand-line)] bg-white px-4 py-3"
            >
              {professionals.map((professional) => (
                <option key={professional.id} value={professional.id}>
                  {professional.displayName}
                </option>
              ))}
            </select>
          </label>
        </div>
      </InfoCard>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {professionals.map((professional) => {
          const isSelected = professional.id === selectedProfessional.id;
          const initials = professional.displayName
            .split(" ")
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("");

          return (
            <button
              key={professional.id}
              type="button"
              onClick={() => setSelectedProfessionalId(professional.id)}
              className={`group rounded-[1.75rem] border p-5 text-left transition ${
                isSelected
                  ? "border-[color:var(--brand-gold)] bg-[linear-gradient(135deg,rgba(255,248,232,0.98),rgba(239,244,234,0.96))] shadow-[0_18px_45px_rgba(183,144,47,0.14)]"
                  : "border-[color:var(--brand-line)] bg-white/72 hover:border-[color:var(--brand-gold)] hover:bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-full text-sm font-semibold ${
                      isSelected
                        ? "bg-[color:var(--brand-olive-deep)] text-white"
                        : "bg-[color:var(--brand-gold-soft)] text-[color:var(--brand-gold-deep)]"
                    }`}
                  >
                    {initials}
                  </div>
                  <div>
                    <p className="font-serif text-2xl text-[color:var(--brand-gold-deep)]">
                      {professional.displayName}
                    </p>
                    <p className="mt-1 text-sm text-[color:var(--brand-ink-soft)]">
                      {professional.serviceLabel}
                    </p>
                  </div>
                </div>
                {isSelected ? (
                  <span className="rounded-full bg-[color:var(--brand-olive-deep)] px-3 py-1 text-xs font-medium uppercase tracking-wide text-white">
                    Activo
                  </span>
                ) : null}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full border border-[color:var(--brand-line)] bg-white/80 px-3 py-1 text-xs text-[color:var(--brand-olive)]">
                  {professional.appointments.length} turno
                  {professional.appointments.length === 1 ? "" : "s"}
                </span>
                <span className="rounded-full border border-[color:var(--brand-line)] bg-white/80 px-3 py-1 text-xs text-[color:var(--brand-olive)]">
                  {professional.availabilityRules.length} regla
                  {professional.availabilityRules.length === 1 ? "" : "s"}
                </span>
                <span className="rounded-full border border-[color:var(--brand-line)] bg-white/80 px-3 py-1 text-xs text-[color:var(--brand-olive)]">
                  {professional.blockedTimes.length} bloqueo
                  {professional.blockedTimes.length === 1 ? "" : "s"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <section className="rounded-[2rem] border border-[color:var(--brand-line)] bg-white/78 p-6 shadow-[0_18px_45px_rgba(96,119,88,0.08)] backdrop-blur">
        <div className="mb-6 flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h3 className="font-serif text-3xl text-[color:var(--brand-gold-deep)]">
              {selectedProfessional.displayName}
            </h3>
            <p className="text-sm text-[color:var(--brand-ink-soft)]">
              {selectedProfessional.serviceLabel}
            </p>
          </div>
          <div className="text-sm text-[color:var(--brand-olive)]">
            {selectedProfessional.appointments.length} turno
            {selectedProfessional.appointments.length === 1 ? "" : "s"} próximo
            {selectedProfessional.appointments.length === 1 ? "" : "s"}
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr_0.9fr]">
          <InfoCard
            title="Agenda"
            description="Próximos turnos registrados para este profesional."
          >
            <div className="space-y-4">
              {selectedProfessional.appointments.length ? (
                selectedProfessional.appointments.map((appointment) => (
                  <div
                    key={appointment.id}
                    className="rounded-3xl border border-slate-900/10 p-4"
                  >
                    <p className="font-medium">{appointment.patientName}</p>
                    <p className="text-sm text-slate-600">
                      {appointment.serviceName}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">
                      {format(new Date(appointment.startsAt), "PPP p", {
                        locale: es
                      })}
                    </p>
                    {appointment.source === "google" ? (
                      <p className="mt-2 text-xs uppercase tracking-wide text-[color:var(--brand-gold-deep)]">
                        Google Calendar
                      </p>
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-600">
                  No hay próximos turnos registrados.
                </p>
              )}
            </div>
          </InfoCard>

          <InfoCard
            title="Disponibilidad semanal"
            description="Reglas horarias usadas para calcular la agenda."
          >
            <div className="space-y-3">
              {selectedProfessional.availabilityRules.length ? (
                selectedProfessional.availabilityRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between rounded-3xl border border-slate-900/10 p-4"
                  >
                    <p className="font-medium">{rule.dayLabel}</p>
                    <p className="text-sm text-slate-600">
                      {rule.startTime} - {rule.endTime}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-600">
                  No hay reglas activas configuradas.
                </p>
              )}
            </div>
          </InfoCard>

          <InfoCard
            title="Bloqueos horarios"
            description="Franjas no disponibles para reserva."
          >
            <div className="space-y-3">
              {selectedProfessional.blockedTimes.length ? (
                selectedProfessional.blockedTimes.map((blockedTime) => (
                  <div
                    key={blockedTime.id}
                    className="rounded-3xl border border-slate-900/10 p-4"
                  >
                    <p className="font-medium">{blockedTime.title}</p>
                    <p className="text-sm text-slate-600">
                      {format(new Date(blockedTime.startsAt), "PPP p", {
                        locale: es
                      })}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-600">
                  Todavía no hay bloqueos configurados.
                </p>
              )}
            </div>
          </InfoCard>
        </div>
      </section>
    </div>
  );
}
