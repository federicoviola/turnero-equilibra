import { NextResponse } from "next/server";
import {
  assignGoogleCalendarToProfessional,
  listAvailableGoogleCalendarsForProfessional
} from "@/modules/calendar-integration/google-calendar.client";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ professionalId: string }> }
) {
  const { professionalId } = await params;

  try {
    const calendars = await listAvailableGoogleCalendarsForProfessional(professionalId);

    return NextResponse.json({
      success: true,
      calendars
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo leer la lista de calendarios."
      },
      { status: 400 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ professionalId: string }> }
) {
  const { professionalId } = await params;

  try {
    const payload = (await request.json()) as { calendarId?: string };

    if (!payload.calendarId) {
      return NextResponse.json(
        { success: false, message: "Falta calendarId para asignar el calendario." },
        { status: 400 }
      );
    }

    const calendar = await assignGoogleCalendarToProfessional({
      professionalId,
      calendarId: payload.calendarId
    });

    return NextResponse.json({
      success: true,
      message: "Calendario asignado correctamente.",
      calendar
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo asignar el calendario."
      },
      { status: 400 }
    );
  }
}
