import { NotificationType } from "@prisma/client";

export type OutgoingWhatsappMessage = {
  to: string;
  template: NotificationType;
  variables: Record<string, string>;
};

export interface WhatsappProviderAdapter {
  send(message: OutgoingWhatsappMessage): Promise<{
    providerMessageId?: string;
    raw?: unknown;
  }>;
}
