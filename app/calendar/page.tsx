import { PageShell } from "@/components/page-shell";
import { CalendarView } from "@/components/calendar-view";
import { getCalendarViewData } from "@/modules/calendar-view/calendar-view.service";

export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams
}: {
  searchParams?: Promise<{ view?: string; date?: string }>;
}) {
  const params = (await searchParams) ?? {};
  const data = await getCalendarViewData(params);

  return (
    <PageShell
      title="Calendario"
      subtitle="Agenda visual de turnos y ocupaciones por profesional."
    >
      <CalendarView {...data} />
    </PageShell>
  );
}
