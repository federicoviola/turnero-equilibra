import { AppointmentStatus } from "@prisma/client";

export function translateAppointmentStatus(status: AppointmentStatus | string) {
  switch (status) {
    case AppointmentStatus.PENDING:
      return "Pendiente";
    case AppointmentStatus.CONFIRMED:
      return "Confirmado";
    case AppointmentStatus.RESCHEDULED:
      return "Reprogramado";
    case AppointmentStatus.CANCELLED_BY_PATIENT:
      return "Cancelado por paciente";
    case AppointmentStatus.CANCELLED_BY_CLINIC:
      return "Cancelado por clínica";
    case AppointmentStatus.COMPLETED:
      return "Completado";
    case AppointmentStatus.NO_SHOW:
      return "Ausente";
    case AppointmentStatus.PENDING_PAYMENT:
      return "Pendiente de pago";
    case AppointmentStatus.PAYMENT_SENT:
      return "Pago enviado";
    case AppointmentStatus.PAYMENT_EXPIRED:
      return "Pago vencido";
    case AppointmentStatus.PARTIALLY_PAID:
      return "Pago parcial";
    default:
      return status;
  }
}
