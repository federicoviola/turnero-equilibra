import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { env } from "@/config/env";

const GOOGLE_AUTH_SCOPES = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly"
] as const;

function getGoogleSecret() {
  const secret = env.GOOGLE_ENCRYPTION_KEY || env.NEXTAUTH_SECRET;

  if (!secret) {
    throw new Error(
      "Falta GOOGLE_ENCRYPTION_KEY o NEXTAUTH_SECRET para cifrar tokens de Google Calendar."
    );
  }

  return secret;
}

function getEncryptionKey() {
  return createHash("sha256").update(getGoogleSecret()).digest();
}

function toBase64Url(value: Buffer | string) {
  return Buffer.from(value)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(`${normalized}${padding}`, "base64");
}

export function encryptGoogleSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [iv, tag, encrypted].map((part) => toBase64Url(part)).join(".");
}

export function decryptGoogleSecret(value: string) {
  const [iv, tag, encrypted] = value.split(".").map(fromBase64Url);
  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

export function buildGoogleOAuthState(payload: { professionalId: string; requestedAt: number }) {
  const body = toBase64Url(JSON.stringify(payload));
  const signature = toBase64Url(
    createHmac("sha256", getGoogleSecret()).update(body).digest()
  );

  return `${body}.${signature}`;
}

export function parseGoogleOAuthState(state: string) {
  const [body, signature] = state.split(".");

  if (!body || !signature) {
    throw new Error("El estado OAuth de Google es inválido.");
  }

  const expectedSignature = toBase64Url(
    createHmac("sha256", getGoogleSecret()).update(body).digest()
  );

  if (signature !== expectedSignature) {
    throw new Error("No se pudo validar el estado OAuth de Google.");
  }

  const payload = JSON.parse(fromBase64Url(body).toString("utf8")) as {
    professionalId: string;
    requestedAt: number;
  };

  if (Date.now() - payload.requestedAt > 10 * 60 * 1000) {
    throw new Error("La autorización de Google expiró. Volvé a intentarlo.");
  }

  return payload;
}

export function buildGoogleAuthorizationUrl(state: string) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_OAUTH_REDIRECT_URL) {
    throw new Error(
      "Faltan GOOGLE_CLIENT_ID o GOOGLE_OAUTH_REDIRECT_URL para iniciar la conexión con Google Calendar."
    );
  }

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  url.searchParams.set("redirect_uri", env.GOOGLE_OAUTH_REDIRECT_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("scope", GOOGLE_AUTH_SCOPES.join(" "));
  url.searchParams.set("state", state);

  return url.toString();
}

export async function exchangeGoogleCodeForTokens(code: string) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_OAUTH_REDIRECT_URL) {
    throw new Error(
      "Faltan GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET o GOOGLE_OAUTH_REDIRECT_URL para completar OAuth."
    );
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: env.GOOGLE_OAUTH_REDIRECT_URL,
      grant_type: "authorization_code"
    })
  });

  const payload = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error_description || payload.error || "Google no devolvió tokens válidos.");
  }

  return payload;
}

export async function refreshGoogleAccessToken(refreshToken: string) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new Error(
      "Faltan GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET para refrescar el token de Google."
    );
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token"
    })
  });

  const payload = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error_description || payload.error || "No se pudo refrescar el token de Google.");
  }

  return payload;
}

export async function fetchGoogleCalendarList(accessToken: string) {
  const response = await fetch("https://www.googleapis.com/calendar/v3/users/me/calendarList", {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  const payload = (await response.json()) as {
    items?: Array<{
      id?: string;
      primary?: boolean;
      summary?: string;
    }>;
    error?: {
      message?: string;
    };
  };

  if (!response.ok) {
    throw new Error(payload.error?.message || "No se pudo obtener la lista de calendarios.");
  }

  return payload.items ?? [];
}

export type GoogleCalendarListItem = {
  id: string;
  summary: string;
  primary: boolean;
  accessRole?: string;
};

export type GoogleCalendarEventItem = {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  start?: {
    dateTime?: string;
    date?: string;
  };
  end?: {
    dateTime?: string;
    date?: string;
  };
};

export function getGoogleScopes() {
  return [...GOOGLE_AUTH_SCOPES];
}
