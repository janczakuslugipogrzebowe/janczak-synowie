"use client";
import type { ReactNode } from "react";
import { TbCheck, TbAlertTriangle, TbX, TbMinus, TbClock, TbArrowUpRight } from "react-icons/tb";
import { surfaceClass } from "@/components/ui/admin-fields";
import type { AuditStatus } from "@/lib/seo/audit-types";
export const kinds = {
  page: "Strony główne",
  service: "Usługi",
  album: "Albumy",
  obituary: "Nekrologi",
} as const;
export const statusLabels = {
  ok: "Poprawne",
  warning: "Ostrzeżenie",
  error: "Błąd",
  skip: "Niezweryfikowane",
};
export function Status({ value, children }: { value: AuditStatus | "neutral"; children?: ReactNode }) {
  const styles = {
    ok: "bg-[#e7f1e9] text-[#356745]",
    warning: "bg-[#f8efd9] text-[#896421]",
    error: "bg-[#fbe6e5] text-[#a73b37]",
    skip: "bg-[#edece7] text-[#6d756d]",
    neutral: "bg-[#edece7] text-[#6d756d]",
  };
  const Icon = { ok: TbCheck, warning: TbAlertTriangle, error: TbX, skip: TbClock, neutral: TbMinus }[value];
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${styles[value]}`}
    >
      <Icon size={15} />
      {children ?? (value === "neutral" ? "Nie dotyczy" : statusLabels[value])}
    </span>
  );
}
export function Panel({
  title,
  description,
  children,
  action,
  className = "",
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`${surfaceClass} min-w-0 overflow-hidden ${className}`}>
      {(title || description || action) && (
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e7e5df] px-5 py-5 sm:px-7">
          <div>
            {title && <h2 className="font-display text-[1.9rem] leading-tight text-[#193027]">{title}</h2>}
            {description && (
              <p className="mt-1 max-w-[75ch] text-sm leading-relaxed text-[#68756b]">{description}</p>
            )}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Metric({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  detail: string;
  tone?: AuditStatus | "neutral";
}) {
  const colors = {
    ok: "text-[#356745]",
    warning: "text-[#896421]",
    error: "text-[#a73b37]",
    skip: "text-[#6d756d]",
    neutral: "text-[#193027]",
  };
  return (
    <div className={`${surfaceClass} min-w-0 p-5 sm:p-6`}>
      <p className="text-[11px] font-bold uppercase tracking-[.13em] text-[#7c806f]">{label}</p>
      <p
        className={`mt-2 font-display text-[clamp(2rem,4vw,3.8rem)] leading-none tabular-nums ${colors[tone]}`}
      >
        {value}
      </p>
      <p className="mt-3 text-xs leading-relaxed text-[#69766b]">{detail}</p>
    </div>
  );
}
export function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#836339] underline decoration-[#b89860]/50 underline-offset-4 hover:text-[#193027]"
    >
      {children}
      <TbArrowUpRight size={16} />
    </a>
  );
}
export async function post<T>(endpoint: string, data: unknown): Promise<T> {
  const r = await fetch(endpoint, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(65000),
  });
  const result = await r.json();
  if (!r.ok) throw new Error(result.error ?? `HTTP ${r.status}`);
  return result as T;
}
