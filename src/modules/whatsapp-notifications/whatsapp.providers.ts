import { env } from "@/config/env";
import type { OutgoingWhatsappMessage, WhatsappProviderAdapter } from "./whatsapp.types";

class MockWhatsappProvider implements WhatsappProviderAdapter {
  async send(message: OutgoingWhatsappMessage) {
    console.info("[mock-whatsapp]", JSON.stringify(message));
    return {
      providerMessageId: `mock-${Date.now()}`,
      raw: message
    };
  }
}

class MetaWhatsappProvider implements WhatsappProviderAdapter {
  async send(message: OutgoingWhatsappMessage) {
    if (!env.WHATSAPP_API_URL || !env.WHATSAPP_API_TOKEN) {
      throw new Error("Meta WhatsApp provider is configured without credentials.");
    }

    return {
      providerMessageId: `meta-pending-${Date.now()}`,
      raw: message
    };
  }
}

export function getWhatsappProvider(): WhatsappProviderAdapter {
  return env.WHATSAPP_PROVIDER === "meta"
    ? new MetaWhatsappProvider()
    : new MockWhatsappProvider();
}
