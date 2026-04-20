"use client";

import { useRouter } from "next/navigation";
import { parse } from "date-fns";
import { useRef, useState, useTransition } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { translateAppointmentStatus } from "@/modules/appointments/appointments.presentation";

type AppointmentRow = {
  id: string;
  startsAt: string;
  status: string;
  professional: { displayName: string };
  patient: { firstName: string; lastName: string };
  service: { name: string };
};

async function parseJsonResponse(response: Response) {
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.message ?? "No se pudo completar la acción.");
  }

  return payload;
}

export function AdminAppointmentsTable({
  appointments
}: {
  appointments: AppointmentRow[];
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [editingAppointmentId, setEditingAppointmentId] = useState<string | null>(null);
  const [rescheduleValue, setRescheduleValue] = useState("");
  const [rescheduleDateInput, setRescheduleDateInput] = useState("");
  const [rescheduleTimeInput, setRescheduleTimeInput] = useState("");
  const nativeDateInputRef = useRef<HTMLInputElement | null>(null);

  function normalizeArgentineDateInput(value: string) {
    const trimmed = value.trim();
    if (!trimmed) {
      return "";
    }

    const parsed = parse(trimmed, "dd/MM/yyyy", new Date());
    if (Number.isNaN(parsed.getTime())) {
      return "";
    }

    return format(parsed, "yyyy-MM-dd");
  }

  async function runAction(
    appointmentId: string,
    method: "PATCH" | "DELETE",
    body?: unknown
  ) {
    const response = await fetch(`/api/admin/appointments/${appointmentId}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });

    const data = await parseJsonResponse(response);
    setFeedback(data.message ?? "Acción realizada.");
    setEditingAppointmentId(null);
    setRescheduleValue("");
    setRescheduleDateInput("");
    setRescheduleTimeInput("");
    startTransition(() => {
      router.refresh();
    });
  }

  async function syncGoogleCalendar() {
    const response = await fetch("/api/admin/calendar/sync", {
      method: "POST"
    });

    const data = await parseJsonResponse(response);
    setFeedback(data.message ?? "Sincronización completada.");
    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {feedback ? <p className="text-sm text-[color:var(--brand-olive)]">{feedback}</p> : <span />}
        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            syncGoogleCalendar().catch((error) =>
              setFeedback(error instanceof Error ? error.message : "No se pudo sincronizar Google Calendar.")
            )
          }
          className="rounded-full border border-[color:var(--brand-line)] px-4 py-2 text-sm text-[color:var(--brand-olive)]"
        >
          Sincronizar Google Calendar
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="pb-3">Inicio</th>
              <th className="pb-3">Profesional</th>
              <th className="pb-3">Paciente</th>
              <th className="pb-3">Servicio</th>
              <th className="pb-3">Estado</th>
              <th className="pb-3">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {appointments.map((appointment) => (
              <tr key={appointment.id} className="border-t border-slate-900/10 align-top">
                <td className="py-3 pr-6">
                  {format(new Date(appointment.startsAt), "PPP p", { locale: es })}
                </td>
                <td className="py-3 pr-6">{appointment.professional.displayName}</td>
                <td className="py-3 pr-6">
                  {appointment.patient.firstName} {appointment.patient.lastName}
                </td>
                <td className="py-3 pr-6">{appointment.service.name}</td>
                <td className="py-3 pr-6">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs uppercase tracking-wide">
                    {translateAppointmentStatus(appointment.status)}
                  </span>
                </td>
                <td className="py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setEditingAppointmentId(appointment.id);
                        const date = new Date(appointment.startsAt);
                        setRescheduleValue(date.toISOString().slice(0, 16));
                        setRescheduleDateInput(format(date, "dd/MM/yyyy"));
                        setRescheduleTimeInput(format(date, "HH:mm"));
                      }}
                      className="rounded-full border border-[color:var(--brand-line)] px-3 py-2 text-xs"
                    >
                      Reprogramar
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        runAction(appointment.id, "PATCH", { action: "cancel" }).catch((error) =>
                          setFeedback(error instanceof Error ? error.message : "No se pudo cancelar.")
                        )
                      }
                      className="rounded-full border border-amber-200 px-3 py-2 text-xs text-amber-800"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        const confirmed = window.confirm(
                          "¿Seguro que querés eliminar este turno? Esta acción borra el registro."
                        );

                        if (!confirmed) {
                          return;
                        }

                        runAction(appointment.id, "DELETE").catch((error) =>
                          setFeedback(error instanceof Error ? error.message : "No se pudo eliminar.")
                        );
                      }}
                      className="rounded-full border border-red-200 px-3 py-2 text-xs text-red-700"
                    >
                      Eliminar
                    </button>
                  </div>

                  {editingAppointmentId === appointment.id ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <input
                          type="text"
                          value={rescheduleDateInput}
                          inputMode="numeric"
                          placeholder="dd/mm/aaaa"
                          onChange={(event) => {
                            const value = event.target.value;
                            setRescheduleDateInput(value);
                            const normalizedDate = normalizeArgentineDateInput(value);
                            setRescheduleValue(
                              normalizedDate && rescheduleTimeInput
                                ? `${normalizedDate}T${rescheduleTimeInput}`
                                : ""
                            );
                          }}
                          className="rounded-2xl border border-[color:var(--brand-line)] px-3 py-2 pr-10 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const input = nativeDateInputRef.current;
                            if (!input) {
                              return;
                            }

                            if (typeof input.showPicker === "function") {
                              input.showPicker();
                              return;
                            }

                            input.focus();
                            input.click();
                          }}
                          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[color:var(--brand-olive)] transition hover:bg-[color:var(--brand-gold-soft)]"
                          aria-label="Abrir calendario"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            className="h-4 w-4"
                            aria-hidden="true"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 3v3M16 3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1Z" />
                          </svg>
                        </button>
                        <input
                          ref={nativeDateInputRef}
                          type="date"
                          tabIndex={-1}
                          aria-hidden="true"
                          value={normalizeArgentineDateInput(rescheduleDateInput)}
                          onChange={(event) => {
                            const value = event.target.value;
                            const formattedDate = value
                              ? format(new Date(`${value}T00:00:00`), "dd/MM/yyyy")
                              : "";
                            setRescheduleDateInput(formattedDate);
                            setRescheduleValue(
                              value && rescheduleTimeInput ? `${value}T${rescheduleTimeInput}` : ""
                            );
                          }}
                          className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0"
                        />
                      </div>
                      <input
                        type="time"
                        value={rescheduleTimeInput}
                        onChange={(event) => {
                          const value = event.target.value;
                          setRescheduleTimeInput(value);
                          const normalizedDate = normalizeArgentineDateInput(rescheduleDateInput);
                          setRescheduleValue(
                            normalizedDate && value ? `${normalizedDate}T${value}` : ""
                          );
                        }}
                        className="rounded-2xl border border-[color:var(--brand-line)] px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={isPending || !rescheduleValue}
                        onClick={() =>
                          runAction(appointment.id, "PATCH", {
                            action: "reschedule",
                            startsAt: new Date(rescheduleValue).toISOString()
                          }).catch((error) =>
                            setFeedback(error instanceof Error ? error.message : "No se pudo reprogramar.")
                          )
                        }
                        className="rounded-full bg-slate-900 px-3 py-2 text-xs text-white"
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAppointmentId(null);
                          setRescheduleValue("");
                          setRescheduleDateInput("");
                          setRescheduleTimeInput("");
                        }}
                        className="rounded-full border border-slate-200 px-3 py-2 text-xs"
                      >
                        Cerrar
                      </button>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
