import { NotificationRecipientType, NotificationType } from "@prisma/client";

export function formatWhatsappRecipientAddress(value: string) {
  const digits = value.replace(/\D/g, "");

  if (value.startsWith("+")) {
    return value;
  }

  if (digits.length >= 10) {
    return `+${digits}`;
  }

  return value;
}

export function translateNotificationType(type: NotificationType) {
  switch (type) {
    case "APPOINTMENT_CONFIRMATION":
      return "Confirmación de turno";
    case "APPOINTMENT_REMINDER_24H":
      return "Recordatorio 24 h";
    case "APPOINTMENT_REMINDER_SAME_DAY":
      return "Recordatorio del día";
    case "APPOINTMENT_CANCELLATION":
      return "Cancelación de turno";
    case "APPOINTMENT_RESCHEDULE":
      return "Reprogramación de turno";
    default:
      return type;
  }
}

export function translateNotificationRecipientType(type: NotificationRecipientType) {
  switch (type) {
    case "PATIENT":
      return "paciente";
    case "PROFESSIONAL":
      return "profesional";
    default:
      return String(type).toLowerCase();
  }
}
