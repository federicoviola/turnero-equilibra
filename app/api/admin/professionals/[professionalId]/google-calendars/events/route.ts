import { NextResponse } from "next/server";
import { listUpcomingGoogleCalendarEvents } from "@/modules/calendar-integration/google-calendar.client";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ professionalId: string }> }
) {
  const { professionalId } = await params;

  try {
    const events = await listUpcomingGoogleCalendarEvents({
      professionalId,
      maxResults: 10
    });

    return NextResponse.json({
      success: true,
      events: events.map((event) => ({
        id: event.id,
        summary: event.summary,
        startsAt: event.startsAt.toISOString(),
        endsAt: event.endsAt.toISOString()
      }))
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "No se pudieron leer los próximos eventos de Google Calendar."
      },
      { status: 400 }
    );
  }
}
