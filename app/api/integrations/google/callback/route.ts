import { NextResponse } from "next/server";
import {
  connectProfessionalGoogleCalendar
} from "@/modules/calendar-integration/google-calendar.client";
import { parseGoogleOAuthState } from "@/modules/calendar-integration/google-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const redirectUrl = new URL("/admin/settings", request.url);

  if (error) {
    redirectUrl.searchParams.set("google", "error");
    redirectUrl.searchParams.set("message", error);
    return NextResponse.redirect(redirectUrl);
  }

  if (!code || !state) {
    redirectUrl.searchParams.set("google", "error");
    redirectUrl.searchParams.set("message", "Faltan code o state en el callback de Google.");
    return NextResponse.redirect(redirectUrl);
  }

  try {
    const parsedState = parseGoogleOAuthState(state);
    await connectProfessionalGoogleCalendar({
      professionalId: parsedState.professionalId,
      code
    });

    redirectUrl.searchParams.set("google", "connected");
    return NextResponse.redirect(redirectUrl);
  } catch (callbackError) {
    redirectUrl.searchParams.set("google", "error");
    redirectUrl.searchParams.set(
      "message",
      callbackError instanceof Error ? callbackError.message : "No se pudo completar la conexión."
    );
    return NextResponse.redirect(redirectUrl);
  }
}
