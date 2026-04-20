import { CalendarProvider } from "@prisma/client";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import type { CalendarBusyRange, CalendarEventUpsertInput, CalendarProviderAdapter } from "./calendar.types";
import { getValidGoogleAccessToken } from "./google-calendar.client";

class MockGoogleCalendarAdapter implements CalendarProviderAdapter {
  readonly provider = CalendarProvider.GOOGLE;

  async getBusyRanges(args: {
    professionalId: string;
    startsAt: Date;
    endsAt: Date;
  }): Promise<CalendarBusyRange[]> {
    const appointments = await prisma.appointment.findMany({
      where: {
        professionalId: args.professionalId,
        startsAt: { lt: args.endsAt },
        endsAt: { gt: args.startsAt },
        status: {
          notIn: ["CANCELLED_BY_CLINIC", "CANCELLED_BY_PATIENT"]
        }
      },
      select: {
        startsAt: true,
        endsAt: true
      }
    });

    return appointments.map((appointment) => ({
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
      source: "local_appointment" as const
    }));
  }

  async createEvent(input: CalendarEventUpsertInput) {
    return {
      externalEventId: `mock-google-${input.appointmentId}`,
      raw: input
    };
  }

  async updateEvent(_externalEventId: string, input: CalendarEventUpsertInput) {
    return {
      raw: input
    };
  }

  async cancelEvent(externalEventId: string) {
    return {
      raw: { externalEventId, cancelled: true }
    };
  }
}

class GoogleCalendarApiAdapter implements CalendarProviderAdapter {
  readonly provider = CalendarProvider.GOOGLE;

  async getBusyRanges(args: {
    professionalId: string;
    startsAt: Date;
    endsAt: Date;
  }): Promise<CalendarBusyRange[]> {
    const { accessToken, calendarId } = await getValidGoogleAccessToken(args.professionalId);
    const response = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        timeMin: args.startsAt.toISOString(),
        timeMax: args.endsAt.toISOString(),
        items: [{ id: calendarId }]
      })
    });

    const payload = (await response.json()) as {
      calendars?: Record<string, { busy?: Array<{ start: string; end: string }> }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      throw new Error(payload.error?.message || "No se pudo consultar la disponibilidad en Google Calendar.");
    }

    const busyItems = payload.calendars?.[calendarId]?.busy ?? [];

    return busyItems.map((item) => ({
      startsAt: new Date(item.start),
      endsAt: new Date(item.end),
      source: "google_calendar" as const
    }));
  }

  async createEvent(input: CalendarEventUpsertInput) {
    const { accessToken, calendarId } = await getValidGoogleAccessToken(input.professionalId);
    const googleEventId = buildGoogleEventId(input.appointmentId);
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(buildGoogleEventPayload(input, googleEventId))
      }
    );

    const payload = (await response.json()) as { id?: string; error?: { message?: string } };

    if (response.status === 409) {
      await this.updateEvent(googleEventId, input);

      return {
        externalEventId: googleEventId,
        raw: { id: googleEventId, reused: true }
      };
    }

    if (!response.ok) {
      throw new Error(payload.error?.message || "No se pudo crear el evento en Google Calendar.");
    }

    return {
      externalEventId: payload.id ?? googleEventId,
      raw: payload
    };
  }

  async updateEvent(externalEventId: string, input: CalendarEventUpsertInput) {
    const { accessToken, calendarId } = await getValidGoogleAccessToken(input.professionalId);
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(externalEventId)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(buildGoogleEventPayload(input))
      }
    );

    const payload = (await response.json()) as { error?: { message?: string } };

    if (!response.ok) {
      throw new Error(payload.error?.message || "No se pudo actualizar el evento en Google Calendar.");
    }

    return {
      raw: payload
    };
  }

  async cancelEvent(externalEventId: string, professionalId?: string) {
    if (!professionalId) {
      throw new Error("Hace falta professionalId para cancelar el evento en Google Calendar.");
    }

    const { accessToken, calendarId } = await getValidGoogleAccessToken(professionalId);
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(externalEventId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok && response.status !== 410 && response.status !== 404) {
      const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      throw new Error(payload?.error?.message || "No se pudo eliminar el evento en Google Calendar.");
    }

    return {
      raw: { deleted: true }
    };
  }
}

function buildGoogleEventId(appointmentId: string) {
  return `eq${createHash("sha256").update(appointmentId).digest("hex").slice(0, 30)}`;
}

function buildGoogleEventPayload(input: CalendarEventUpsertInput, eventId?: string) {
  return {
    id: eventId,
    summary: input.title,
    description:
      input.description ||
      `Paciente: ${input.patientName}\nTelefono: ${input.patientPhone}\nTurno originado en Equilibra.`,
    start: {
      dateTime: input.startsAt.toISOString()
    },
    end: {
      dateTime: input.endsAt.toISOString()
    },
    extendedProperties: {
      private: {
        equilibraAppointmentId: input.appointmentId
      }
    }
  };
}

export const mockCalendarProviderRegistry: Record<CalendarProvider, CalendarProviderAdapter> = {
  GOOGLE: new MockGoogleCalendarAdapter()
};

export const calendarProviderRegistry: Record<CalendarProvider, CalendarProviderAdapter> = {
  GOOGLE: new GoogleCalendarApiAdapter()
};
