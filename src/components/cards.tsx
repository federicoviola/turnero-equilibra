import type { ReactNode } from "react";

export function InfoCard({
  title,
  description,
  children
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[2rem] border border-[color:var(--brand-line)] bg-white/82 p-6 shadow-[0_18px_45px_rgba(96,119,88,0.08)] backdrop-blur">
      <div className="mb-4">
        <h3 className="font-serif text-2xl text-[color:var(--brand-gold-deep)]">{title}</h3>
        {description ? <p className="mt-1 text-sm text-[color:var(--brand-ink-soft)]">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
