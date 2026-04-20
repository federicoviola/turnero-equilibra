import { NextResponse } from "next/server";
import { buildGoogleAuthorizationUrl, buildGoogleOAuthState } from "@/modules/calendar-integration/google-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const professionalId = searchParams.get("professionalId");

  if (!professionalId) {
    return NextResponse.json(
      { success: false, message: "Falta professionalId para iniciar la conexión." },
      { status: 400 }
    );
  }

  try {
    const state = buildGoogleOAuthState({
      professionalId,
      requestedAt: Date.now()
    });

    return NextResponse.redirect(buildGoogleAuthorizationUrl(state));
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo iniciar la conexión con Google."
      },
      { status: 400 }
    );
  }
}
