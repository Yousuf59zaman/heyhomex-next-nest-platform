import type { LucideIcon } from "lucide-react";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 rounded-3xl bg-[#1d1f23] px-6 py-7 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#7b61ff]"><Icon className="size-6" /></span>
        <div><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#a79bf3]">{eyebrow}</p><h1 className="mt-1 text-3xl font-bold">{title}</h1><p className="mt-1 max-w-2xl text-sm leading-6 text-white/65">{description}</p></div>
      </div>
      {action}
    </header>
  );
}
