import { PageShell } from "@/components/page-shell";
import { BookingForm } from "@/components/booking-form";
import { listProfessionals } from "@/modules/professionals/professionals.repository";

export const dynamic = "force-dynamic";

export default async function BookingPage() {
  const professionals = await listProfessionals();

  return (
    <PageShell
      title="Reservar un turno"
      subtitle="Los pacientes pueden elegir profesional, servicio, fecha y horario mientras el backend aplica reglas de disponibilidad, políticas de reserva, auditoría y notificaciones."
    >
      <BookingForm professionals={professionals} />
    </PageShell>
  );
}
