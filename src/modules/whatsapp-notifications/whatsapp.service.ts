import { NotificationChannel, NotificationRecipientType, NotificationStatus, NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getWhatsappProvider } from "./whatsapp.providers";
import type { NotificationDispatchResult } from "@/modules/shared/types";

export async function sendAppointmentNotification(args: {
  appointmentId: string;
  recipientType: NotificationRecipientType;
  recipientAddress: string;
  type: NotificationType;
  variables: Record<string, string>;
}): Promise<NotificationDispatchResult> {
  const provider = getWhatsappProvider();

  try {
    const response = await provider.send({
      to: args.recipientAddress,
      template: args.type,
      variables: args.variables
    });

    await prisma.notificationLog.create({
      data: {
        appointmentId: args.appointmentId,
        channel: NotificationChannel.WHATSAPP,
        type: args.type,
        recipientType: args.recipientType,
        recipientAddress: args.recipientAddress,
        provider: "whatsapp",
        providerMessageId: response.providerMessageId,
        payload: (response.raw ?? null) as Prisma.InputJsonValue,
        status: NotificationStatus.SENT,
        sentAt: new Date()
      }
    });

    return {
      success: true,
      providerMessageId: response.providerMessageId,
      status: NotificationStatus.SENT,
      type: args.type
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown WhatsApp provider error";

    await prisma.notificationLog.create({
      data: {
        appointmentId: args.appointmentId,
        channel: NotificationChannel.WHATSAPP,
        type: args.type,
        recipientType: args.recipientType,
        recipientAddress: args.recipientAddress,
        provider: "whatsapp",
        status: NotificationStatus.FAILED,
        errorMessage: message
      }
    });

    return {
      success: false,
      status: NotificationStatus.FAILED,
      type: args.type,
      errorMessage: message
    };
  }
}
