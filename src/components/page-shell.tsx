import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import type { ReactNode } from "react";

const navigation = [
  { href: "/", label: "Inicio" },
  { href: "/calendar", label: "Calendario" },
  { href: "/book", label: "Reservar" },
  { href: "/admin/appointments", label: "Administración" },
  { href: "/professional", label: "Profesional" },
  { href: "/admin/settings", label: "Configuración" }
];

export function PageShell({
  title,
  subtitle,
  children
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,rgba(249,245,237,0.96),rgba(255,253,248,0.98)_40%,rgba(238,242,232,0.94)_100%)] text-stone-900">
      <header className="border-b border-[color:var(--brand-line)] bg-white/78 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-[1.25rem] border border-[color:var(--brand-line)] bg-white p-2.5 shadow-[0_10px_30px_rgba(103,127,94,0.08)]">
              <Image
                src="/logo.png"
                alt="Equilibra logo"
                width={72}
                height={72}
                className="h-14 w-14 object-contain"
                priority
              />
            </div>
            <div>
              <h1 className="font-serif text-2xl tracking-[0.04em] text-[color:var(--brand-gold-deep)]">Equilibra</h1>
              <p className="text-sm text-[color:var(--brand-ink-soft)]">Panel de turnos</p>
            </div>
          </div>
          <nav className="flex flex-wrap gap-2">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full border border-[color:var(--brand-line)] bg-white/60 px-4 py-2 text-sm text-[color:var(--brand-olive)] transition hover:border-[color:var(--brand-gold)] hover:bg-[color:var(--brand-gold-soft)] hover:text-[color:var(--brand-gold-deep)]"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8 rounded-[1.75rem] border border-[color:var(--brand-line)] bg-white/76 px-6 py-5 shadow-[0_14px_40px_rgba(96,119,88,0.06)] backdrop-blur">
          <div className="flex flex-col gap-2">
            <h2 className="font-serif text-3xl leading-tight text-[color:var(--brand-gold-deep)] lg:text-4xl">{title}</h2>
            {subtitle ? <p className="max-w-3xl text-sm text-[color:var(--brand-ink-soft)]">{subtitle}</p> : null}
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
