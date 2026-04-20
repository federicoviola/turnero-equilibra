import { AppointmentStatus } from "@prisma/client";
import {
  addDays,
  addMonths,
  addWeeks,
  endOfDay,
  endOfMonth,
  format,
  isSameDay,
  isToday,
  parse,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek
} from "date-fns";
import { es } from "date-fns/locale";
import { listAppointments } from "@/modules/appointments/appointments.repository";
import { translateAppointmentStatus } from "@/modules/appointments/appointments.presentation";
import { listProfessionals } from "@/modules/professionals/professionals.repository";
import { listUpcomingExternalAgendaItems } from "@/modules/calendar-integration/calendar-read-models";
import { reconcileGoogleCalendarAppointments } from "@/modules/calendar-integration/calendar-sync.service";

export type CalendarViewMode = "day" | "week" | "month";

type CalendarEntry = {
  id: string;
  professionalId: string;
  professionalName: string;
  startsAt: string;
  endsAt: string;
  title: string;
  subtitle: string;
  source: "appointment" | "google_calendar";
  statusLabel: string | null;
};

type CalendarProfessional = {
  id: string;
  displayName: string;
};

type CalendarDay = {
  key: string;
  label: string;
  shortLabel: string;
  dayNumber: string;
  fullDateLabel: string;
  isToday: boolean;
  inCurrentMonth?: boolean;
};

export async function getCalendarViewData(args?: {
  view?: string;
  date?: string;
}) {
  await reconcileGoogleCalendarAppointments().catch(() => undefined);
  const view = normalizeView(args?.view);
  const selectedDate = normalizeDate(args?.date);
  const range = getRangeForView(view, selectedDate);

  const [professionals, appointments, externalAgendaItems] = await Promise.all([
    listProfessionals(),
    listAppointments({
      startsAtFrom: range.startsAt,
      startsAtTo: range.endsAt
    }),
    listUpcomingExternalAgendaItems({
      timeMin: range.startsAt,
      timeMax: range.endsAt,
      maxResultsPerProfessional: view === "month" ? 80 : 30
    })
  ]);

  const visibleAppointments = appointments.filter(
    (appointment) =>
      appointment.status !== AppointmentStatus.CANCELLED_BY_PATIENT &&
      appointment.status !== AppointmentStatus.CANCELLED_BY_CLINIC
  );

  const entries: CalendarEntry[] = [
    ...visibleAppointments.map((appointment) => ({
      id: appointment.id,
      professionalId: appointment.professionalId,
      professionalName: appointment.professional.displayName,
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt.toISOString(),
      title: `${appointment.patient.firstName} ${appointment.patient.lastName}`,
      subtitle: appointment.service.name,
      source: "appointment" as const,
      statusLabel: translateAppointmentStatus(appointment.status)
    })),
    ...externalAgendaItems.map((item) => ({
      id: item.id,
      professionalId: item.professionalId,
      professionalName: item.professionalName,
      startsAt: item.startsAt.toISOString(),
      endsAt: item.endsAt.toISOString(),
      title: item.title,
      subtitle: "Google Calendar",
      source: "google_calendar" as const,
      statusLabel: null
    }))
  ].sort((left, right) => new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime());

  return {
    view,
    selectedDate: format(selectedDate, "yyyy-MM-dd"),
    selectedDateLabel: format(selectedDate, "dd/MM/yyyy", { locale: es }),
    title: getHeaderTitle(view, selectedDate),
    summary: getHeaderSummary(view, selectedDate),
    prevDate: format(getAdjacentDate(view, selectedDate, -1), "yyyy-MM-dd"),
    nextDate: format(getAdjacentDate(view, selectedDate, 1), "yyyy-MM-dd"),
    todayDate: format(new Date(), "yyyy-MM-dd"),
    professionals: professionals.map<CalendarProfessional>((professional) => ({
      id: professional.id,
      displayName: professional.displayName
    })),
    entries,
    days: buildDaysForView(view, selectedDate),
    monthWeeks: view === "month" ? buildMonthWeeks(selectedDate) : []
  };
}

function normalizeView(view?: string): CalendarViewMode {
  if (view === "day" || view === "week" || view === "month") {
    return view;
  }

  return "week";
}

function normalizeDate(date?: string) {
  if (!date) {
    return new Date();
  }

  const parsedArgentineDate = parse(date, "dd/MM/yyyy", new Date());
  if (!Number.isNaN(parsedArgentineDate.getTime())) {
    return parsedArgentineDate;
  }

  const parsed = parseISO(date);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function getRangeForView(view: CalendarViewMode, selectedDate: Date) {
  switch (view) {
    case "day":
      return {
        startsAt: startOfDay(selectedDate),
        endsAt: endOfDay(selectedDate)
      };
    case "month":
      return {
        startsAt: startOfWeek(startOfMonth(selectedDate), { weekStartsOn: 1 }),
        endsAt: addDays(startOfWeek(endOfMonth(selectedDate), { weekStartsOn: 1 }), 5)
      };
    case "week":
    default:
      return {
        startsAt: startOfWeek(selectedDate, { weekStartsOn: 1 }),
        endsAt: addDays(startOfWeek(selectedDate, { weekStartsOn: 1 }), 5)
      };
  }
}

function buildDaysForView(view: CalendarViewMode, selectedDate: Date): CalendarDay[] {
  if (view === "day") {
    return [buildDay(selectedDate)];
  }

  if (view === "week") {
    const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
    return Array.from({ length: 6 }, (_, index) => buildDay(addDays(weekStart, index)));
  }

  return [];
}

function buildMonthWeeks(selectedDate: Date) {
  const monthStart = startOfMonth(selectedDate);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });

  return Array.from({ length: 6 }, (_, weekIndex) =>
    Array.from({ length: 6 }, (_, dayIndex) => {
      const date = addDays(gridStart, weekIndex * 7 + dayIndex);

      return {
        key: format(date, "yyyy-MM-dd"),
        label: format(date, "EEEE d", { locale: es }),
        dayNumber: format(date, "d"),
        fullDateLabel: format(date, "dd/MM/yyyy", { locale: es }),
        isToday: isToday(date),
        inCurrentMonth: date.getMonth() === selectedDate.getMonth()
      };
    })
  );
}

function buildDay(date: Date): CalendarDay {
  return {
    key: format(date, "yyyy-MM-dd"),
    label: format(date, "EEEE d 'de' MMMM", { locale: es }),
    shortLabel: format(date, "EEE", { locale: es }),
    dayNumber: format(date, "d"),
    fullDateLabel: format(date, "dd/MM/yyyy", { locale: es }),
    isToday: isToday(date)
  };
}

function getHeaderTitle(view: CalendarViewMode, selectedDate: Date) {
  switch (view) {
    case "day":
      return `${format(selectedDate, "EEEE d 'de' MMMM", { locale: es })} · ${format(selectedDate, "dd/MM/yyyy", { locale: es })}`;
    case "month":
      return `${format(selectedDate, "MMMM 'de' yyyy", { locale: es })} · ${format(selectedDate, "MM/yyyy", { locale: es })}`;
    case "week":
    default: {
      const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
      const weekEnd = addDays(weekStart, 5);
      return `${format(weekStart, "dd/MM/yyyy", { locale: es })} - ${format(weekEnd, "dd/MM/yyyy", { locale: es })}`;
    }
  }
}

function getHeaderSummary(view: CalendarViewMode, selectedDate: Date) {
  if (view === "day") {
    return isSameDay(selectedDate, new Date()) ? "Agenda del día actual." : "Agenda diaria por profesional.";
  }

  if (view === "month") {
    return "Vista mensual consolidada de turnos y ocupaciones.";
  }

  return "Vista semanal por profesional con turnos y eventos externos.";
}

function getAdjacentDate(view: CalendarViewMode, selectedDate: Date, direction: -1 | 1) {
  switch (view) {
    case "day":
      return addDays(selectedDate, direction);
    case "month":
      return addMonths(selectedDate, direction);
    case "week":
    default:
      return addWeeks(selectedDate, direction);
  }
}
