import { NextResponse } from "next/server";
import {
  cancelAppointment,
  deleteAppointment,
  rescheduleAppointment
} from "@/modules/appointments/appointments.service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ appointmentId: string }> }
) {
  const { appointmentId } = await params;

  try {
    const payload = (await request.json()) as {
      action?: "cancel" | "reschedule";
      startsAt?: string;
    };

    if (payload.action === "cancel") {
      await cancelAppointment({
        appointmentId,
        cancelledBy: "clinic"
      });

      return NextResponse.json({
        success: true,
        message: "Turno cancelado."
      });
    }

    if (payload.action === "reschedule") {
      if (!payload.startsAt) {
        return NextResponse.json(
          { success: false, message: "Falta la nueva fecha y hora." },
          { status: 400 }
        );
      }

      await rescheduleAppointment({
        appointmentId,
        startsAt: new Date(payload.startsAt)
      });

      return NextResponse.json({
        success: true,
        message: "Turno reprogramado."
      });
    }

    return NextResponse.json(
      { success: false, message: "Acción no soportada." },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo actualizar el turno."
      },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ appointmentId: string }> }
) {
  const { appointmentId } = await params;

  try {
    await deleteAppointment(appointmentId);

    return NextResponse.json({
      success: true,
      message: "Turno eliminado."
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo eliminar el turno."
      },
      { status: 400 }
    );
  }
}
