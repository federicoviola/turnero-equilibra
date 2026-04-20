import { NextResponse } from "next/server";
import { bookingRequestSchema } from "@/modules/appointments/appointments.schemas";
import { createAppointmentFromPublicBooking } from "@/modules/appointments/appointments.service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const json = await request.json();
  const payload = bookingRequestSchema.parse(json);

  try {
    const appointment = await createAppointmentFromPublicBooking(payload);

    return NextResponse.json({
      success: true,
      appointmentId: appointment.id,
      status: appointment.status,
      message:
        appointment.status === "PENDING_PAYMENT"
          ? "El turno fue creado con pago pendiente. La arquitectura ya está preparada para la siguiente etapa."
          : "Turno reservado correctamente."
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo procesar la reserva."
      },
      { status: 400 }
    );
  }
}
