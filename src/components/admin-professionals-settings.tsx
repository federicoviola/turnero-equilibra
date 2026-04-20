"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

type SettingsProfessional = {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  displayName: string;
  specialty: string | null;
  whatsappPhone: string;
  email: string;
  timezone: string;
  isActive: boolean;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  services: Array<{
    serviceId: string;
    service: {
      id: string;
      name: string;
    };
  }>;
  availabilityRules: Array<{
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    slotIntervalMinutes: number;
    isActive: boolean;
  }>;
  blockedTimes: Array<{
    id: string;
    title: string;
    reason: string | null;
    startAt: string;
    endAt: string;
  }>;
  calendarConnections: Array<{
    provider: "GOOGLE";
    status: "NOT_CONNECTED" | "CONNECTED" | "EXPIRED" | "REVOKED";
    externalAccountEmail: string | null;
    externalCalendarId: string | null;
  }>;
};

type SettingsService = {
  id: string;
  name: string;
};

type AvailableGoogleCalendar = {
  id: string;
  summary: string;
  primary: boolean;
  selected: boolean;
};

type GoogleCalendarPreviewEvent = {
  id: string;
  summary: string;
  startsAt: string;
  endsAt: string;
};

const dayLabels = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

async function parseJsonResponse(response: Response) {
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.message ?? "No se pudo completar la acción.");
  }

  return payload;
}

export function AdminProfessionalsSettings({
  professionals,
  services
}: {
  professionals: SettingsProfessional[];
  services: SettingsService[];
}) {
  return (
    <div className="space-y-6">
      {professionals.map((professional) => (
        <ProfessionalEditor
          key={professional.id}
          professional={professional}
          services={services}
        />
      ))}
    </div>
  );
}

function ProfessionalEditor({
  professional,
  services
}: {
  professional: SettingsProfessional;
  services: SettingsService[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);
  const assignedServiceIds = new Set(professional.services.map((entry) => entry.serviceId));
  const googleConnection = professional.calendarConnections.find(
    (connection) => connection.provider === "GOOGLE"
  );
  const [availableCalendars, setAvailableCalendars] = useState<AvailableGoogleCalendar[]>([]);
  const [calendarSelection, setCalendarSelection] = useState(
    googleConnection?.externalCalendarId ?? ""
  );
  const [isLoadingCalendars, setIsLoadingCalendars] = useState(false);
  const [previewEvents, setPreviewEvents] = useState<GoogleCalendarPreviewEvent[]>([]);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  useEffect(() => {
    setCalendarSelection(googleConnection?.externalCalendarId ?? "");
  }, [googleConnection?.externalCalendarId]);

  useEffect(() => {
    if (googleConnection?.status !== "CONNECTED") {
      setAvailableCalendars([]);
      setPreviewEvents([]);
      return;
    }

    const controller = new AbortController();
    setIsLoadingCalendars(true);

    fetch(`/api/admin/professionals/${professional.id}/google-calendars`, {
      signal: controller.signal
    })
      .then(async (response) => {
        const data = await parseJsonResponse(response);
        setAvailableCalendars(data.calendars ?? []);
      })
      .catch(() => {
        setAvailableCalendars([]);
      })
      .finally(() => {
        setIsLoadingCalendars(false);
      });

    return () => controller.abort();
  }, [googleConnection?.status, professional.id]);

  useEffect(() => {
    if (googleConnection?.status !== "CONNECTED" || !googleConnection.externalCalendarId) {
      setPreviewEvents([]);
      return;
    }

    const controller = new AbortController();
    setIsLoadingPreview(true);

    fetch(`/api/admin/professionals/${professional.id}/google-calendars/events`, {
      signal: controller.signal
    })
      .then(async (response) => {
        const data = await parseJsonResponse(response);
        setPreviewEvents(data.events ?? []);
      })
      .catch(() => {
        setPreviewEvents([]);
      })
      .finally(() => {
        setIsLoadingPreview(false);
      });

    return () => controller.abort();
  }, [googleConnection?.status, googleConnection?.externalCalendarId, professional.id]);

  async function submitJson(url: string, method: string, body?: unknown) {
    const response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });

    const data = await parseJsonResponse(response);
    setFeedback(data.message ?? "Cambios guardados.");
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <section className="rounded-[2rem] border border-[color:var(--brand-line)] bg-white/82 p-6 shadow-[0_18px_45px_rgba(96,119,88,0.08)] backdrop-blur">
      <div className="mb-6 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="font-serif text-3xl text-[color:var(--brand-gold-deep)]">{professional.displayName}</h3>
          <p className="text-sm text-[color:var(--brand-ink-soft)]">
            {professional.email} · {professional.whatsappPhone}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium uppercase tracking-wide ${
              professional.isActive
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-200 text-slate-700"
            }`}
          >
            {professional.isActive ? "Activo" : "Inactivo"}
          </span>
          {feedback ? <p className="text-sm text-[color:var(--brand-olive)]">{feedback}</p> : null}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <form
          className="grid gap-4 rounded-3xl border border-[color:var(--brand-line)] bg-[linear-gradient(180deg,rgba(255,251,242,0.92),rgba(239,244,234,0.88))] p-5 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            submitJson(`/api/admin/professionals/${professional.id}`, "PATCH", {
              firstName: String(formData.get("firstName") ?? ""),
              lastName: String(formData.get("lastName") ?? ""),
              displayName: String(formData.get("displayName") ?? ""),
              specialty: String(formData.get("specialty") ?? ""),
              email: String(formData.get("email") ?? ""),
              whatsappPhone: String(formData.get("whatsappPhone") ?? ""),
              timezone: String(formData.get("timezone") ?? ""),
              isActive: Boolean(formData.get("isActive")),
              bufferBeforeMinutes: Number(formData.get("bufferBeforeMinutes") ?? 0),
              bufferAfterMinutes: Number(formData.get("bufferAfterMinutes") ?? 0)
            }).catch((error) => setFeedback(error instanceof Error ? error.message : "No se pudo guardar."));
          }}
        >
          <p className="md:col-span-2 font-medium text-[color:var(--brand-gold-deep)]">Datos básicos</p>
          <label className="grid gap-2 text-sm">
            <span>Nombre</span>
            <input name="firstName" defaultValue={professional.firstName} className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3" />
          </label>
          <label className="grid gap-2 text-sm">
            <span>Apellido</span>
            <input name="lastName" defaultValue={professional.lastName} className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3" />
          </label>
          <label className="grid gap-2 text-sm">
            <span>Nombre visible</span>
            <input name="displayName" defaultValue={professional.displayName} className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3" />
          </label>
          <label className="grid gap-2 text-sm">
            <span>Especialidad</span>
            <input name="specialty" defaultValue={professional.specialty ?? ""} className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3" />
          </label>
          <label className="grid gap-2 text-sm">
            <span>Email</span>
            <input name="email" type="email" defaultValue={professional.email} className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3" />
          </label>
          <label className="grid gap-2 text-sm">
            <span>WhatsApp</span>
            <input name="whatsappPhone" defaultValue={professional.whatsappPhone} className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3" />
          </label>
          <label className="grid gap-2 text-sm">
            <span>Zona horaria</span>
            <input name="timezone" defaultValue={professional.timezone} className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3" />
          </label>
          <label className="grid gap-2 text-sm">
            <span>Buffer antes</span>
            <input name="bufferBeforeMinutes" type="number" min="0" defaultValue={professional.bufferBeforeMinutes} className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3" />
          </label>
          <label className="grid gap-2 text-sm">
            <span>Buffer después</span>
            <input name="bufferAfterMinutes" type="number" min="0" defaultValue={professional.bufferAfterMinutes} className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3" />
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input name="isActive" type="checkbox" defaultChecked={professional.isActive} className="h-4 w-4" />
            <span>Profesional activo</span>
          </label>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={isPending}
              className="rounded-full bg-[color:var(--brand-olive-deep)] px-5 py-3 text-sm text-white disabled:opacity-60"
            >
              Guardar datos básicos
            </button>
          </div>
        </form>

        <div className="space-y-6">
          <form
            className="rounded-3xl border border-[color:var(--brand-line)] bg-white/70 p-5"
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              submitJson(`/api/admin/professionals/${professional.id}/services`, "PUT", {
                serviceIds: formData.getAll("serviceIds").map(String)
              }).catch((error) => setFeedback(error instanceof Error ? error.message : "No se pudo guardar."));
            }}
          >
            <p className="mb-4 font-medium text-[color:var(--brand-gold-deep)]">Servicios asignados</p>
            <div className="space-y-3">
              {services.map((service) => (
                <label key={service.id} className="flex items-center gap-3 rounded-2xl border border-[color:var(--brand-line)] px-4 py-3 text-sm">
                  <input
                    name="serviceIds"
                    type="checkbox"
                    value={service.id}
                    defaultChecked={assignedServiceIds.has(service.id)}
                    className="h-4 w-4"
                  />
                  <span>{service.name}</span>
                </label>
              ))}
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="mt-4 rounded-full bg-[color:var(--brand-gold-deep)] px-5 py-3 text-sm text-white disabled:opacity-60"
            >
              Guardar servicios
            </button>
          </form>

          <div className="rounded-3xl border border-[color:var(--brand-line)] bg-white/70 p-5">
            <p className="mb-2 font-medium text-[color:var(--brand-gold-deep)]">Google Calendar</p>
            <p className="text-sm text-[color:var(--brand-ink-soft)]">
              Conectá la cuenta real de Google del profesional para leer disponibilidad ocupada y crear eventos automáticamente.
            </p>

            <div className="mt-4 rounded-2xl border border-[color:var(--brand-line)] bg-[linear-gradient(180deg,rgba(255,251,242,0.92),rgba(239,244,234,0.88))] p-4">
              <p className="text-sm">
                Estado:{" "}
                <span className="font-medium">
                  {googleConnection?.status === "CONNECTED"
                    ? "Conectado"
                    : googleConnection?.status === "EXPIRED"
                      ? "Expirado"
                      : googleConnection?.status === "REVOKED"
                        ? "Revocado"
                        : "No conectado"}
                </span>
              </p>
              {googleConnection?.externalAccountEmail ? (
                <p className="mt-2 text-sm text-[color:var(--brand-ink-soft)]">
                  Cuenta: {googleConnection.externalAccountEmail}
                </p>
              ) : null}
              {googleConnection?.externalCalendarId ? (
                <p className="mt-1 text-sm text-[color:var(--brand-ink-soft)]">
                  Calendario: {googleConnection.externalAccountEmail ?? googleConnection.externalCalendarId}
                </p>
              ) : null}

              {googleConnection?.status === "CONNECTED" ? (
                <div className="mt-4 grid gap-3">
                  <label className="grid gap-2 text-sm">
                    <span className="font-medium text-[color:var(--brand-olive)]">
                      Calendario asignado al profesional
                    </span>
                    <select
                      value={calendarSelection}
                      onChange={(event) => setCalendarSelection(event.target.value)}
                      className="rounded-2xl border border-[color:var(--brand-line)] bg-white px-4 py-3"
                      disabled={isLoadingCalendars}
                    >
                      <option value="">
                        {isLoadingCalendars ? "Cargando calendarios..." : "Seleccionar calendario"}
                      </option>
                      {availableCalendars.map((calendar) => (
                        <option key={calendar.id} value={calendar.id}>
                          {calendar.summary}
                          {calendar.primary ? " (principal)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={!calendarSelection || isPending || isLoadingCalendars}
                    onClick={() =>
                      submitJson(
                        `/api/admin/professionals/${professional.id}/google-calendars`,
                        "PATCH",
                        { calendarId: calendarSelection }
                      ).catch((error) =>
                        setFeedback(error instanceof Error ? error.message : "No se pudo asignar el calendario.")
                      )
                    }
                    className="w-fit rounded-full bg-[color:var(--brand-gold-deep)] px-5 py-3 text-sm text-white disabled:opacity-60"
                  >
                    Guardar calendario asignado
                  </button>
                </div>
              ) : null}

              {googleConnection?.status === "CONNECTED" ? (
                <div className="mt-5 rounded-2xl border border-[color:var(--brand-line)] bg-white/80 p-4">
                  <p className="font-medium text-[color:var(--brand-gold-deep)]">
                    Vista previa de próximos eventos
                  </p>
                  <div className="mt-3 space-y-3">
                    {isLoadingPreview ? (
                      <p className="text-sm text-[color:var(--brand-ink-soft)]">
                        Cargando eventos...
                      </p>
                    ) : previewEvents.length ? (
                      previewEvents.map((event) => (
                        <div key={event.id} className="rounded-2xl border border-[color:var(--brand-line)] p-3">
                          <p className="text-sm font-medium">{event.summary}</p>
                          <p className="text-sm text-[color:var(--brand-ink-soft)]">
                            {format(new Date(event.startsAt), "PPP p", { locale: es })}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-[color:var(--brand-ink-soft)]">
                        No se encontraron próximos eventos en el calendario asignado.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-3">
                <a
                  href={`/api/integrations/google/start?professionalId=${professional.id}`}
                  className="rounded-full bg-[color:var(--brand-olive-deep)] px-5 py-3 text-sm text-white"
                >
                  {googleConnection?.status === "CONNECTED"
                    ? "Reconectar Google Calendar"
                    : "Conectar Google Calendar"}
                </a>
                {googleConnection?.status === "CONNECTED" ? (
                  <button
                    type="button"
                    onClick={() =>
                      submitJson("/api/integrations/google/disconnect", "POST", {
                        professionalId: professional.id
                      }).catch((error) =>
                        setFeedback(error instanceof Error ? error.message : "No se pudo desconectar.")
                      )
                    }
                    className="rounded-full border border-red-200 px-5 py-3 text-sm text-red-700"
                  >
                    Desconectar
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-3xl border border-[color:var(--brand-line)] bg-white/70 p-5">
          <p className="mb-4 font-medium text-[color:var(--brand-gold-deep)]">Disponibilidad semanal</p>
          <div className="space-y-4">
            {professional.availabilityRules.map((rule) => (
              <form
                key={rule.id}
                className="grid gap-3 rounded-2xl border border-[color:var(--brand-line)] p-4 md:grid-cols-[1.1fr_repeat(3,0.8fr)_auto]"
                onSubmit={(event) => {
                  event.preventDefault();
                  const formData = new FormData(event.currentTarget);
                  submitJson(`/api/admin/availability-rules/${rule.id}`, "PATCH", {
                    startTime: String(formData.get("startTime") ?? ""),
                    endTime: String(formData.get("endTime") ?? ""),
                    slotIntervalMinutes: Number(formData.get("slotIntervalMinutes") ?? 30),
                    isActive: Boolean(formData.get("isActive"))
                  }).catch((error) => setFeedback(error instanceof Error ? error.message : "No se pudo guardar."));
                }}
              >
                <div className="flex items-center">
                  <p className="font-medium">{dayLabels[rule.dayOfWeek] ?? `Día ${rule.dayOfWeek}`}</p>
                </div>
                <input name="startTime" type="time" defaultValue={rule.startTime} className="rounded-2xl border border-[color:var(--brand-line)] px-3 py-2 text-sm" />
                <input name="endTime" type="time" defaultValue={rule.endTime} className="rounded-2xl border border-[color:var(--brand-line)] px-3 py-2 text-sm" />
                <input name="slotIntervalMinutes" type="number" min="5" defaultValue={rule.slotIntervalMinutes} className="rounded-2xl border border-[color:var(--brand-line)] px-3 py-2 text-sm" />
                <label className="flex items-center gap-2 text-sm">
                  <input name="isActive" type="checkbox" defaultChecked={rule.isActive} className="h-4 w-4" />
                  Activo
                </label>
                <button type="submit" disabled={isPending} className="rounded-full bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-60">
                  Guardar
                </button>
              </form>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[color:var(--brand-line)] bg-white/70 p-5">
          <p className="mb-4 font-medium text-[color:var(--brand-gold-deep)]">Bloqueos horarios</p>
          <form
            className="grid gap-3 rounded-2xl border border-[color:var(--brand-line)] bg-[linear-gradient(180deg,rgba(255,251,242,0.92),rgba(239,244,234,0.88))] p-4"
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              submitJson(`/api/admin/professionals/${professional.id}/blocked-times`, "POST", {
                title: String(formData.get("title") ?? ""),
                reason: String(formData.get("reason") ?? ""),
                startAt: String(formData.get("startAt") ?? ""),
                endAt: String(formData.get("endAt") ?? "")
              })
                .then(() => {
                  event.currentTarget.reset();
                })
                .catch((error) => setFeedback(error instanceof Error ? error.message : "No se pudo guardar."));
            }}
          >
            <input name="title" placeholder="Título del bloqueo" className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3 text-sm" />
            <input name="reason" placeholder="Motivo opcional" className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3 text-sm" />
            <input name="startAt" type="datetime-local" className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3 text-sm" />
            <input name="endAt" type="datetime-local" className="rounded-2xl border border-[color:var(--brand-line)] px-4 py-3 text-sm" />
            <button type="submit" disabled={isPending} className="rounded-full bg-[color:var(--brand-olive-deep)] px-4 py-3 text-sm text-white disabled:opacity-60">
              Agregar bloqueo
            </button>
          </form>

          <div className="mt-4 space-y-3">
            {professional.blockedTimes.length ? (
              professional.blockedTimes.map((blockedTime) => (
                <div key={blockedTime.id} className="rounded-2xl border border-[color:var(--brand-line)] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{blockedTime.title}</p>
                      {blockedTime.reason ? <p className="text-sm text-[color:var(--brand-ink-soft)]">{blockedTime.reason}</p> : null}
                      <p className="mt-2 text-sm text-[color:var(--brand-olive)]">
                        {format(new Date(blockedTime.startAt), "PPP p", { locale: es })} - {format(new Date(blockedTime.endAt), "PPP p", { locale: es })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        submitJson(`/api/admin/blocked-times/${blockedTime.id}`, "DELETE").catch((error) =>
                          setFeedback(error instanceof Error ? error.message : "No se pudo eliminar.")
                        )
                      }
                      className="rounded-full border border-red-200 px-3 py-2 text-sm text-red-700"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-[color:var(--brand-ink-soft)]">Todavía no hay bloqueos cargados.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
