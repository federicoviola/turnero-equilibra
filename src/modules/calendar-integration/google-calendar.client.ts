import { CalendarConnectionStatus, CalendarProvider } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  decryptGoogleSecret,
  encryptGoogleSecret,
  type GoogleCalendarEventItem,
  exchangeGoogleCodeForTokens,
  fetchGoogleCalendarList,
  type GoogleCalendarListItem,
  refreshGoogleAccessToken
} from "./google-auth";

export class GoogleCalendarSyncTokenExpiredError extends Error {
  constructor() {
    super("El sync token de Google Calendar expiró y hace falta una resincronización completa.");
    this.name = "GoogleCalendarSyncTokenExpiredError";
  }
}

function isAssignableGoogleCalendar(calendar: {
  id?: string;
  summary?: string;
  accessRole?: string;
}) {
  if (!calendar.id || !calendar.summary) {
    return false;
  }

  if (!["owner", "writer"].includes(calendar.accessRole ?? "")) {
    return false;
  }

  if (
    calendar.id.includes("#contacts@group.v.calendar.google.com") ||
    calendar.id.includes("holiday.calendar.google.com")
  ) {
    return false;
  }

  return true;
}

export async function connectProfessionalGoogleCalendar(args: {
  professionalId: string;
  code: string;
}) {
  const professional = await prisma.professional.findUnique({
    where: { id: args.professionalId },
    include: {
      calendarConnections: true
    }
  });

  if (!professional) {
    throw new Error("Profesional no encontrado.");
  }

  const tokens = await exchangeGoogleCodeForTokens(args.code);
  if (!tokens.access_token) {
    throw new Error("Google no devolvió access_token en el intercambio OAuth.");
  }

  const calendars = await fetchGoogleCalendarList(tokens.access_token);
  const primaryCalendar = calendars.find((entry) => entry.primary) ?? calendars[0];

  await prisma.calendarConnection.upsert({
    where: {
      professionalId_provider: {
        professionalId: professional.id,
        provider: CalendarProvider.GOOGLE
      }
    },
    update: {
      status: CalendarConnectionStatus.CONNECTED,
      externalCalendarId: primaryCalendar?.id ?? "primary",
      externalAccountEmail: primaryCalendar?.id ?? professional.email,
      accessTokenEncrypted: encryptGoogleSecret(tokens.access_token),
      refreshTokenEncrypted: tokens.refresh_token
        ? encryptGoogleSecret(tokens.refresh_token)
        : professional.calendarConnections.find((entry) => entry.provider === CalendarProvider.GOOGLE)
            ?.refreshTokenEncrypted,
      accessTokenExpiresAt: tokens.expires_in
        ? new Date(Date.now() + tokens.expires_in * 1000)
        : null,
      scope: tokens.scope ?? null,
      syncToken: null
    },
    create: {
      professionalId: professional.id,
      provider: CalendarProvider.GOOGLE,
      status: CalendarConnectionStatus.CONNECTED,
      externalCalendarId: primaryCalendar?.id ?? "primary",
      externalAccountEmail: primaryCalendar?.id ?? professional.email,
      accessTokenEncrypted: encryptGoogleSecret(tokens.access_token),
      refreshTokenEncrypted: tokens.refresh_token
        ? encryptGoogleSecret(tokens.refresh_token)
        : null,
      accessTokenExpiresAt: tokens.expires_in
        ? new Date(Date.now() + tokens.expires_in * 1000)
        : null,
      scope: tokens.scope ?? null,
      syncToken: null
    }
  });
}

export async function disconnectProfessionalGoogleCalendar(professionalId: string) {
  await prisma.calendarConnection.updateMany({
    where: {
      professionalId,
      provider: CalendarProvider.GOOGLE
    },
    data: {
      status: CalendarConnectionStatus.REVOKED,
      accessTokenEncrypted: null,
      refreshTokenEncrypted: null,
      accessTokenExpiresAt: null,
      syncToken: null,
      webhookChannelId: null,
      webhookResourceId: null
    }
  });
}

export async function getValidGoogleAccessToken(professionalId: string) {
  const connection = await prisma.calendarConnection.findUnique({
    where: {
      professionalId_provider: {
        professionalId,
        provider: CalendarProvider.GOOGLE
      }
    }
  });

  if (!connection || connection.status !== CalendarConnectionStatus.CONNECTED) {
    throw new Error("Google Calendar no está conectado para este profesional.");
  }

  if (!connection.accessTokenEncrypted) {
    throw new Error("No hay access token almacenado para este profesional.");
  }

  const expiresSoon =
    !connection.accessTokenExpiresAt ||
    connection.accessTokenExpiresAt.getTime() <= Date.now() + 60_000;

  if (!expiresSoon) {
    return {
      accessToken: decryptGoogleSecret(connection.accessTokenEncrypted),
      calendarId: connection.externalCalendarId || "primary",
      accountEmail: connection.externalAccountEmail
    };
  }

  if (!connection.refreshTokenEncrypted) {
    throw new Error("La conexión con Google expiró y no hay refresh token para renovarla.");
  }

  const refreshed = await refreshGoogleAccessToken(
    decryptGoogleSecret(connection.refreshTokenEncrypted)
  );

  if (!refreshed.access_token) {
    throw new Error("Google no devolvió un access_token al refrescar la conexión.");
  }

  await prisma.calendarConnection.update({
    where: {
      professionalId_provider: {
        professionalId,
        provider: CalendarProvider.GOOGLE
      }
    },
    data: {
      accessTokenEncrypted: encryptGoogleSecret(refreshed.access_token),
      accessTokenExpiresAt: refreshed.expires_in
        ? new Date(Date.now() + refreshed.expires_in * 1000)
        : null,
      scope: refreshed.scope ?? connection.scope
    }
  });

  return {
    accessToken: refreshed.access_token,
    calendarId: connection.externalCalendarId || "primary",
    accountEmail: connection.externalAccountEmail
  };
}

export async function listAvailableGoogleCalendarsForProfessional(professionalId: string) {
  const { accessToken, calendarId } = await getValidGoogleAccessToken(professionalId);
  const calendars = await fetchGoogleCalendarList(accessToken);

  return calendars
    .filter(
      (
        calendar
      ): calendar is Required<Pick<GoogleCalendarListItem, "id" | "summary">> & GoogleCalendarListItem =>
        isAssignableGoogleCalendar(calendar)
    )
    .map((calendar) => ({
      id: calendar.id,
      summary: calendar.summary,
      primary: Boolean(calendar.primary),
      selected: calendar.id === calendarId
    }));
}

export async function assignGoogleCalendarToProfessional(args: {
  professionalId: string;
  calendarId: string;
}) {
  const { accessToken } = await getValidGoogleAccessToken(args.professionalId);
  const calendars = await fetchGoogleCalendarList(accessToken);
  const selectedCalendar = calendars.find(
    (calendar) => calendar.id === args.calendarId && isAssignableGoogleCalendar(calendar)
  );

  if (!selectedCalendar?.id) {
    throw new Error("El calendario seleccionado no está disponible para esta cuenta de Google.");
  }

  await prisma.calendarConnection.update({
    where: {
      professionalId_provider: {
        professionalId: args.professionalId,
        provider: CalendarProvider.GOOGLE
      }
    },
    data: {
      externalCalendarId: selectedCalendar.id,
      externalAccountEmail: selectedCalendar.summary,
      syncToken: null
    }
  });

  return selectedCalendar;
}

export async function listUpcomingGoogleCalendarEvents(args: {
  professionalId: string;
  timeMin?: Date;
  timeMax?: Date;
  maxResults?: number;
}) {
  const { accessToken, calendarId } = await getValidGoogleAccessToken(args.professionalId);
  const timeMin = args.timeMin ?? new Date();
  const maxResults = args.maxResults ?? 10;
  const url = new URL(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`
  );

  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("timeMin", timeMin.toISOString());
  if (args.timeMax) {
    url.searchParams.set("timeMax", args.timeMax.toISOString());
  }
  url.searchParams.set("maxResults", String(maxResults));

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  const payload = (await response.json()) as {
    items?: GoogleCalendarEventItem[];
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new Error(payload.error?.message || "No se pudieron listar los próximos eventos de Google Calendar.");
  }

  return (payload.items ?? [])
    .filter((item) => Boolean(item.id && (item.start?.dateTime || item.start?.date)))
    .map((item) => ({
      id: item.id as string,
      summary: item.summary ?? "Evento de Google Calendar",
      startsAt: new Date(item.start?.dateTime ?? item.start?.date ?? ""),
      endsAt: new Date(item.end?.dateTime ?? item.end?.date ?? item.start?.dateTime ?? item.start?.date ?? ""),
      description: item.description ?? null
    }))
    .filter((item) => !Number.isNaN(item.startsAt.getTime()));
}

export async function getGoogleCalendarEvent(args: {
  professionalId: string;
  eventId: string;
}) {
  const { accessToken, calendarId } = await getValidGoogleAccessToken(args.professionalId);
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(args.eventId)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  );

  if (response.status === 404 || response.status === 410) {
    return null;
  }

  const payload = (await response.json()) as GoogleCalendarEventItem & {
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new Error(payload.error?.message || "No se pudo leer el evento de Google Calendar.");
  }

  const startsAt = new Date(payload.start?.dateTime ?? payload.start?.date ?? "");
  const endsAt = new Date(
    payload.end?.dateTime ?? payload.end?.date ?? payload.start?.dateTime ?? payload.start?.date ?? ""
  );

  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    throw new Error("Google Calendar devolvió un evento sin fechas válidas.");
  }

  return {
    id: payload.id ?? args.eventId,
    status: payload.status ?? "confirmed",
    summary: payload.summary ?? "Evento de Google Calendar",
    description: payload.description ?? null,
    startsAt,
    endsAt
  };
}

export async function listGoogleCalendarEventsForSync(args: {
  professionalId: string;
  syncToken?: string | null;
  pageToken?: string;
}) {
  const { accessToken, calendarId } = await getValidGoogleAccessToken(args.professionalId);
  const url = new URL(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`
  );

  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("showDeleted", "true");
  url.searchParams.set("maxResults", "250");

  if (args.syncToken) {
    url.searchParams.set("syncToken", args.syncToken);
  }

  if (args.pageToken) {
    url.searchParams.set("pageToken", args.pageToken);
  }

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  if (response.status === 410) {
    throw new GoogleCalendarSyncTokenExpiredError();
  }

  const payload = (await response.json()) as {
    items?: GoogleCalendarEventItem[];
    nextPageToken?: string;
    nextSyncToken?: string;
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new Error(payload.error?.message || "No se pudo sincronizar eventos de Google Calendar.");
  }

  return {
    items: payload.items ?? [],
    nextPageToken: payload.nextPageToken ?? null,
    nextSyncToken: payload.nextSyncToken ?? null
  };
}
