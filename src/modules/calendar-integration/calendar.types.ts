import { CalendarProvider } from "@prisma/client";

export type CalendarBusyRange = {
  startsAt: Date;
  endsAt: Date;
  source: "local_appointment" | "google_calendar" | "blocked_time";
};

export type CalendarEventUpsertInput = {
  appointmentId: string;
  professionalId: string;
  title: string;
  description?: string;
  startsAt: Date;
  endsAt: Date;
  patientName: string;
  patientPhone: string;
};

export interface CalendarProviderAdapter {
  readonly provider: CalendarProvider;
  getBusyRanges(args: {
    professionalId: string;
    startsAt: Date;
    endsAt: Date;
  }): Promise<CalendarBusyRange[]>;
  createEvent(input: CalendarEventUpsertInput): Promise<{
    externalEventId?: string;
    raw?: unknown;
  }>;
  updateEvent(
    externalEventId: string,
    input: CalendarEventUpsertInput
  ): Promise<{ raw?: unknown }>;
  cancelEvent(externalEventId: string, professionalId?: string): Promise<{ raw?: unknown }>;
}
