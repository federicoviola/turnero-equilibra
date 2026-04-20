import { NextResponse } from "next/server";
import { reconcileGoogleCalendarAppointments } from "@/modules/calendar-integration/calendar-sync.service";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const result = await reconcileGoogleCalendarAppointments();

    return NextResponse.json({
      success: true,
      message: `Sincronización completada. Revisados: ${result.checked}. Reprogramados: ${result.rescheduled}. Cancelados: ${result.cancelled}.`,
      result
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo sincronizar Google Calendar."
      },
      { status: 500 }
    );
  }
}
