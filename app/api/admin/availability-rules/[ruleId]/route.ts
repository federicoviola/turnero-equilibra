import { NextResponse } from "next/server";
import { updateAvailabilityRule } from "@/modules/settings/settings-admin.service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ ruleId: string }> }
) {
  const { ruleId } = await params;

  try {
    const payload = await request.json();
    await updateAvailabilityRule(ruleId, payload);

    return NextResponse.json({ success: true, message: "Disponibilidad actualizada." });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo actualizar la disponibilidad."
      },
      { status: 400 }
    );
  }
}
