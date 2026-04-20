import { NextResponse } from "next/server";
import { disconnectProfessionalGoogleCalendar } from "@/modules/calendar-integration/google-calendar.client";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as { professionalId?: string };

    if (!payload.professionalId) {
      return NextResponse.json(
        { success: false, message: "Falta professionalId para desconectar." },
        { status: 400 }
      );
    }

    await disconnectProfessionalGoogleCalendar(payload.professionalId);

    return NextResponse.json({
      success: true,
      message: "La conexión con Google Calendar fue eliminada."
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo desconectar Google Calendar."
      },
      { status: 400 }
    );
  }
}
