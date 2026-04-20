import Link from "next/link";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { CalendarViewMode } from "@/modules/calendar-view/calendar-view.service";

type CalendarEntry = {
  id: string;
  professionalId: string;
  professionalName: string;
  startsAt: string;
  endsAt: string;
  title: string;
  subtitle: string;
  source: "appointment" | "google_calendar";
  statusLabel: string | null;
};

type CalendarProfessional = {
  id: string;
  displayName: string;
};

type CalendarDay = {
  key: string;
  label: string;
  shortLabel: string;
  dayNumber: string;
  fullDateLabel: string;
  isToday: boolean;
};

type CalendarMonthDay = {
  key: string;
  label: string;
  dayNumber: string;
  isToday: boolean;
  inCurrentMonth: boolean;
};

export function CalendarView(props: {
  view: CalendarViewMode;
  selectedDate: string;
  selectedDateLabel: string;
  title: string;
  summary: string;
  prevDate: string;
  nextDate: string;
  todayDate: string;
  professionals: CalendarProfessional[];
  entries: CalendarEntry[];
  days: CalendarDay[];
  monthWeeks: CalendarMonthDay[][];
}) {
  const buildHref = (view: CalendarViewMode, date: string) => `/calendar?view=${view}&date=${date}`;

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[color:var(--brand-line)] bg-white/82 p-5 shadow-[0_12px_30px_rgba(96,119,88,0.05)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[color:var(--brand-olive)]">Calendario</p>
            <h3 className="mt-2 font-serif text-2xl text-[color:var(--brand-gold-deep)]">{props.title}</h3>
            <p className="mt-1 text-sm text-[color:var(--brand-ink-soft)]">{props.summary}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={buildHref(props.view, props.prevDate)} className="rounded-full border border-[color:var(--brand-line)] px-4 py-2 text-sm">
              Anterior
            </Link>
            <Link href={buildHref(props.view, props.todayDate)} className="rounded-full border border-[color:var(--brand-line)] px-4 py-2 text-sm">
              Hoy
            </Link>
            <Link href={buildHref(props.view, props.nextDate)} className="rounded-full border border-[color:var(--brand-line)] px-4 py-2 text-sm">
              Siguiente
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(["day", "week", "month"] as const).map((view) => (
            <Link
              key={view}
              href={buildHref(view, props.selectedDate)}
              className={
                props.view === view
                  ? "rounded-full bg-[color:var(--brand-olive)] px-4 py-2 text-sm text-white"
                  : "rounded-full border border-[color:var(--brand-line)] px-4 py-2 text-sm text-[color:var(--brand-olive)]"
              }
            >
              {view === "day" ? "Día" : view === "week" ? "Semana" : "Mes"}
            </Link>
          ))}

          <form method="get" className="ml-auto flex items-center gap-2">
            <input type="hidden" name="view" value={props.view} />
            <input
              type="text"
              name="date"
              defaultValue={props.selectedDateLabel}
              inputMode="numeric"
              placeholder="dd/mm/aaaa"
              className="rounded-2xl border border-[color:var(--brand-line)] bg-white px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-full border border-[color:var(--brand-line)] px-4 py-2 text-sm">
              Ir
            </button>
          </form>
        </div>
      </section>

      {props.view === "month" ? (
        <MonthGrid entries={props.entries} monthWeeks={props.monthWeeks} />
      ) : (
        <ProfessionalsAgenda professionals={props.professionals} days={props.days} entries={props.entries} />
      )}
    </div>
  );
}

function ProfessionalsAgenda(props: {
  professionals: CalendarProfessional[];
  days: CalendarDay[];
  entries: CalendarEntry[];
}) {
  return (
    <section className="overflow-hidden rounded-[1.75rem] border border-[color:var(--brand-line)] bg-white/84 shadow-[0_12px_30px_rgba(96,119,88,0.05)]">
      <div
        className="grid border-b border-[color:var(--brand-line)] bg-[color:var(--brand-gold-soft)]/50"
        style={{ gridTemplateColumns: `220px repeat(${props.days.length}, minmax(0, 1fr))` }}
      >
        <div className="px-4 py-4 text-sm font-medium text-[color:var(--brand-olive-deep)]">Profesional</div>
        {props.days.map((day) => (
          <div key={day.key} className="border-l border-[color:var(--brand-line)] px-4 py-4">
            <p className="text-xs uppercase tracking-[0.22em] text-[color:var(--brand-olive)]">{day.shortLabel}</p>
            <p className="mt-1 text-sm font-medium text-stone-900">{day.label}</p>
            <p className="mt-1 text-xs text-[color:var(--brand-ink-soft)]">{day.fullDateLabel}</p>
          </div>
        ))}
      </div>

      {props.professionals.map((professional) => (
        <div
          key={professional.id}
          className="grid border-b border-[color:var(--brand-line)] last:border-b-0"
          style={{ gridTemplateColumns: `220px repeat(${props.days.length}, minmax(0, 1fr))` }}
        >
          <div className="px-4 py-4">
            <p className="font-medium text-stone-900">{professional.displayName}</p>
          </div>

          {props.days.map((day) => {
            const cellEntries = props.entries.filter(
              (entry) =>
                entry.professionalId === professional.id &&
                format(new Date(entry.startsAt), "yyyy-MM-dd") === day.key
            );

            return (
              <div key={`${professional.id}-${day.key}`} className="min-h-28 border-l border-[color:var(--brand-line)] px-3 py-3">
                <div className="space-y-2">
                  {cellEntries.length > 0 ? (
                    cellEntries.map((entry) => <CalendarEntryCard key={`${entry.source}-${entry.id}`} entry={entry} compact />)
                  ) : (
                    <p className="text-xs text-[color:var(--brand-ink-soft)]">Sin turnos</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}

function MonthGrid(props: {
  entries: CalendarEntry[];
  monthWeeks: CalendarMonthDay[][];
}) {
  return (
    <section className="overflow-hidden rounded-[1.75rem] border border-[color:var(--brand-line)] bg-white/84 shadow-[0_12px_30px_rgba(96,119,88,0.05)]">
      <div className="grid grid-cols-6 border-b border-[color:var(--brand-line)] bg-[color:var(--brand-gold-soft)]/50">
        {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((label) => (
          <div key={label} className="px-3 py-3 text-sm font-medium text-[color:var(--brand-olive-deep)]">
            {label}
          </div>
        ))}
      </div>

      {props.monthWeeks.map((week, index) => (
        <div key={`week-${index}`} className="grid grid-cols-6 border-b border-[color:var(--brand-line)] last:border-b-0">
          {week.map((day) => {
            const dayEntries = props.entries.filter(
              (entry) => format(new Date(entry.startsAt), "yyyy-MM-dd") === day.key
            );

            return (
              <div
                key={day.key}
                className={`min-h-40 border-l border-[color:var(--brand-line)] px-3 py-3 first:border-l-0 ${day.inCurrentMonth ? "bg-white/70" : "bg-stone-50/70"}`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className={`text-sm font-medium ${day.inCurrentMonth ? "text-stone-900" : "text-stone-400"}`}>
                    {day.dayNumber}
                  </p>
                  {day.isToday ? (
                    <span className="rounded-full bg-[color:var(--brand-olive)] px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-white">
                      Hoy
                    </span>
                  ) : null}
                </div>
                <div className="space-y-2">
                  {dayEntries.slice(0, 4).map((entry) => (
                    <CalendarEntryCard key={`${entry.source}-${entry.id}`} entry={entry} />
                  ))}
                  {dayEntries.length > 4 ? (
                    <p className="text-xs text-[color:var(--brand-ink-soft)]">
                      +{dayEntries.length - 4} más
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}

function CalendarEntryCard({ entry, compact = false }: { entry: CalendarEntry; compact?: boolean }) {
  return (
    <div
      className={`rounded-2xl border px-3 py-2 ${
        entry.source === "google_calendar"
          ? "border-[color:var(--brand-gold)]/45 bg-[color:var(--brand-gold-soft)]/55"
          : "border-[color:var(--brand-line)] bg-white/80"
      }`}
    >
      <p className={`${compact ? "text-xs" : "text-sm"} font-medium text-stone-900`}>
        {format(new Date(entry.startsAt), "HH:mm", { locale: es })} · {entry.title}
      </p>
      <p className="mt-1 text-xs text-[color:var(--brand-ink-soft)]">
        {entry.professionalName} · {entry.subtitle}
      </p>
      {entry.statusLabel ? (
        <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-[color:var(--brand-olive)]">
          {entry.statusLabel}
        </p>
      ) : null}
    </div>
  );
}
