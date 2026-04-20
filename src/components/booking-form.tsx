"use client";

import { format, parse } from "date-fns";
import { useEffect, useMemo, useRef, useState } from "react";
import { getProfessionalServicesLabel } from "@/modules/professionals/professionals.presentation";

type BookingFormProps = {
  professionals: Array<{
    id: string;
    displayName: string;
    specialty: string | null;
    services: Array<{
      service: {
        id: string;
        name: string;
        durationMinutes: number;
      };
    }>;
  }>;
};

type AvailabilitySlot = {
  startsAt: string;
  endsAt: string;
  isAvailable: boolean;
  reason?: string;
};

type BookingFeedback = {
  kind: "success" | "error";
  title: string;
  message: string;
};

export function BookingForm({ professionals }: BookingFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [selectedProfessionalId, setSelectedProfessionalId] = useState(professionals[0]?.id ?? "");
  const [selectedServiceId, setSelectedServiceId] = useState(
    professionals[0]?.services[0]?.service.id ?? ""
  );
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedDateInput, setSelectedDateInput] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [feedback, setFeedback] = useState<BookingFeedback | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const nativeDateInputRef = useRef<HTMLInputElement | null>(null);

  const selectedProfessional = useMemo(
    () => professionals.find((professional) => professional.id === selectedProfessionalId),
    [professionals, selectedProfessionalId]
  );

  const services = selectedProfessional?.services ?? [];

  useEffect(() => {
    if (!feedback) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setFeedback(null);
    }, 4500);

    return () => window.clearTimeout(timeout);
  }, [feedback]);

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

  useEffect(() => {
    if (!selectedProfessionalId || !selectedServiceId || !selectedDate) {
      setSlots([]);
      setSelectedTime("");
      return;
    }

    const controller = new AbortController();

    async function loadSlots() {
      setIsLoadingSlots(true);
      const searchParams = new URLSearchParams({
        professionalId: selectedProfessionalId,
        serviceId: selectedServiceId,
        date: selectedDate
      });

      const response = await fetch(`/api/public/availability?${searchParams.toString()}`, {
        signal: controller.signal
      });
      const data = await response.json();
      setSlots(data.slots ?? []);
      setSelectedTime("");
      setIsLoadingSlots(false);
    }

    loadSlots().catch(() => {
      setSlots([]);
      setSelectedTime("");
      setIsLoadingSlots(false);
    });

    return () => controller.abort();
  }, [selectedProfessionalId, selectedServiceId, selectedDate]);

  async function handleSubmit(formData: FormData) {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    const payload = {
      professionalId: formData.get("professionalId"),
      serviceId: formData.get("serviceId"),
      date: selectedDate,
      time: selectedTime,
      notes: formData.get("notes"),
      patient: {
        firstName: formData.get("firstName"),
        lastName: formData.get("lastName"),
        email: formData.get("email"),
        phone: formData.get("phone"),
        whatsappPhone: formData.get("whatsappPhone")
      }
    };

    const response = await fetch("/api/public/booking", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok) {
      setFeedback({
        kind: "error",
        title: "No se pudo completar la reserva",
        message: data.message ?? "Revisá los datos e intentá nuevamente."
      });
      setIsSubmitting(false);
      return;
    }

    setFeedback({
      kind: "success",
      title: "Reserva realizada con éxito",
      message:
        data.message ??
        `Turno registrado con ${selectedProfessional?.displayName ?? "el profesional"} el ${selectedDateInput} a las ${selectedTime}.`
    });

    setSelectedDate("");
    setSelectedDateInput("");
    setSelectedTime("");
    setSlots([]);
    formRef.current?.reset();
    setIsSubmitting(false);
  }

  return (
    <div className="space-y-5">
      {feedback ? (
        <div className="fixed left-1/2 top-6 z-50 w-[min(94vw,44rem)] -translate-x-1/2 animate-[fade-in_0.18s_ease-out]">
          <div
            className={`rounded-[1.75rem] border p-5 shadow-[0_22px_50px_rgba(15,23,42,0.14)] backdrop-blur ${
              feedback.kind === "success"
                ? "border-emerald-300 bg-emerald-100 text-emerald-950 shadow-emerald-200/70"
                : "border-rose-200 bg-rose-50 text-rose-950 shadow-rose-100/60"
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl font-bold ${
                    feedback.kind === "success"
                      ? "bg-emerald-700 text-white"
                      : "bg-rose-700 text-white"
                  }`}
                >
                  {feedback.kind === "success" ? "✓" : "!"}
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] opacity-70">
                    {feedback.kind === "success" ? "Reserva confirmada" : "Error de reserva"}
                  </p>
                  <p className="mt-1 text-xl font-semibold">{feedback.title}</p>
                  <p className="mt-2 text-base opacity-85">{feedback.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="rounded-full border border-current/10 px-2 py-1 text-xs opacity-70 transition hover:opacity-100"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <form
        ref={formRef}
        action={handleSubmit}
        className="grid gap-6 rounded-[2rem] border border-slate-900/10 bg-white/85 p-6 shadow-sm shadow-slate-900/5 md:grid-cols-2"
      >
      <label className="grid gap-2 text-sm">
        <span>Profesional</span>
        <select
          name="professionalId"
          value={selectedProfessionalId}
          onChange={(event) => {
            const nextProfessionalId = event.target.value;
            setSelectedProfessionalId(nextProfessionalId);
            const nextProfessional = professionals.find((entry) => entry.id === nextProfessionalId);
            setSelectedServiceId(nextProfessional?.services[0]?.service.id ?? "");
            setSelectedDate("");
            setSelectedDateInput("");
            setSelectedTime("");
          }}
          className="rounded-2xl border border-slate-900/10 px-4 py-3"
        >
          {professionals.map((professional) => (
            <option key={professional.id} value={professional.id}>
              {professional.displayName} - {getProfessionalServicesLabel(professional)}
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-2 text-sm">
        <span>Servicio</span>
        <select
          name="serviceId"
          value={selectedServiceId}
          onChange={(event) => {
            setSelectedServiceId(event.target.value);
            setSelectedTime("");
          }}
          className="rounded-2xl border border-slate-900/10 px-4 py-3"
        >
          {services.map((entry) => (
            <option key={entry.service.id} value={entry.service.id}>
              {entry.service.name} ({entry.service.durationMinutes} min)
            </option>
          ))}
        </select>
      </label>

      <label className="grid gap-2 text-sm">
        <span>Fecha</span>
        <div className="relative">
          <input
            name="date"
            type="text"
            required
            value={selectedDateInput}
            inputMode="numeric"
            placeholder="dd/mm/aaaa"
            onChange={(event) => {
              const value = event.target.value;
              setSelectedDateInput(value);

              const normalizedDate = normalizeArgentineDateInput(value);
              setSelectedDate(normalizedDate);

              if (!normalizedDate) {
                setSelectedTime("");
              }
            }}
            className="min-w-0 w-full rounded-2xl border border-slate-900/10 px-4 py-3 pr-12"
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
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[color:var(--brand-olive)] transition hover:bg-[color:var(--brand-gold-soft)]"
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
            value={selectedDate}
            onChange={(event) => {
              const value = event.target.value;
              setSelectedDate(value);
              setSelectedDateInput(
                value ? format(new Date(`${value}T00:00:00`), "dd/MM/yyyy") : ""
              );
              setSelectedTime("");
            }}
            className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0"
          />
        </div>
      </label>

      <div className="grid gap-2 text-sm md:col-span-2">
        <span>Horarios disponibles</span>
        <div className="flex min-h-16 flex-wrap gap-2 rounded-2xl border border-slate-900/10 p-3">
          {!selectedDate ? (
            <p className="text-sm text-slate-500">Elegí una fecha para cargar horarios disponibles.</p>
          ) : isLoadingSlots ? (
            <p className="text-sm text-slate-500">Cargando horarios...</p>
          ) : slots.filter((slot) => slot.isAvailable).length ? (
            slots
              .filter((slot) => slot.isAvailable)
              .map((slot) => {
                const label = format(new Date(slot.startsAt), "HH:mm");
                return (
                  <button
                    key={slot.startsAt}
                    type="button"
                    onClick={() => setSelectedTime(label)}
                    className={`rounded-full px-4 py-2 text-sm transition ${
                      selectedTime === label
                        ? "bg-teal-700 text-white"
                        : "border border-slate-900/10 bg-slate-50 text-slate-700 hover:border-teal-700 hover:text-teal-700"
                    }`}
                  >
                    {label}
                  </button>
                );
              })
          ) : (
            <p className="text-sm text-slate-500">No hay horarios disponibles para esa fecha.</p>
          )}
        </div>
        <input name="time" type="hidden" required value={selectedTime} readOnly />
      </div>

      <label className="grid gap-2 text-sm">
        <span>Nombre</span>
        <input name="firstName" required className="rounded-2xl border border-slate-900/10 px-4 py-3" />
      </label>

      <label className="grid gap-2 text-sm">
        <span>Apellido</span>
        <input name="lastName" required className="rounded-2xl border border-slate-900/10 px-4 py-3" />
      </label>

      <label className="grid gap-2 text-sm">
        <span>Email</span>
        <input name="email" type="email" className="rounded-2xl border border-slate-900/10 px-4 py-3" />
      </label>

      <label className="grid gap-2 text-sm">
        <span>Teléfono</span>
        <input name="phone" required className="rounded-2xl border border-slate-900/10 px-4 py-3" />
      </label>

      <label className="grid gap-2 text-sm">
        <span>Teléfono de WhatsApp</span>
        <input name="whatsappPhone" required className="rounded-2xl border border-slate-900/10 px-4 py-3" />
      </label>

      <label className="grid gap-2 text-sm md:col-span-2">
        <span>Notas</span>
        <textarea name="notes" rows={4} className="rounded-2xl border border-slate-900/10 px-4 py-3" />
      </label>

      <div className="flex items-center justify-between gap-4 md:col-span-2">
        <p className="text-sm text-slate-600">
          Las reservas online se validan contra reglas semanales, bloqueos horarios, turnos existentes y eventos ocupados en calendario.
        </p>
        <button
          type="submit"
          disabled={isSubmitting || !selectedTime}
          className="rounded-full bg-teal-700 px-5 py-3 text-sm font-medium text-white transition hover:bg-teal-800 disabled:opacity-50"
        >
          {isSubmitting ? "Enviando..." : "Reservar turno"}
        </button>
      </div>

      </form>
    </div>
  );
}
