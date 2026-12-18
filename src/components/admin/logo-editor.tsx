"use client";
import { useState } from "react";
import { TbPhoto, TbTypography, TbDeviceDesktop, TbDeviceMobile } from "react-icons/tb";
import { SiteLogo } from "@/components/site-logo";
import { Field, fieldClass, surfaceClass, primaryButton, subtleButton } from "@/components/ui/admin-fields";
import { DEFAULT_LOGO, type LogoSettings } from "@/lib/settings/schema";

export default function LogoEditor({
  logo: l,
  onChange,
  disabled,
}: {
  logo: LogoSettings;
  onChange: (logo: LogoSettings) => void;
  disabled: boolean;
}) {
  const [mobile, setMobile] = useState(false);
  const set = (change: Partial<LogoSettings>) => onChange({ ...l, ...change });
  function slider(
    key: "size" | "spacing" | "subSize" | "gap" | "width" | "height",
    label: string,
    min: number,
    max: number,
  ) {
    return (
      <Field label={label + " · " + l[key] + (key === "spacing" ? "%" : " px")}>
        <input
          type="range"
          className="h-8 w-full cursor-pointer accent-[#224537]"
          min={min}
          max={max}
          step={key === "spacing" ? 0.5 : 1}
          value={l[key]}
          onChange={(e) => set({ [key]: e.target.valueAsNumber })}
        />
      </Field>
    );
  }
  return (
    <section className={surfaceClass + " p-6 md:p-9"}>
      <h2 className="mb-5 font-display text-[32px] font-semibold">Logo w nagłówku</h2>
      <fieldset disabled={disabled} className="grid min-w-0 items-start gap-7 xl:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["text", "Tekstowe", TbTypography],
                ["image", "Graficzne", TbPhoto],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                type="button"
                key={mode}
                aria-pressed={l.mode === mode}
                className={l.mode === mode ? primaryButton : subtleButton}
                onClick={() => set({ mode })}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </div>
          {l.mode === "text" ? (
            <>
              <Field label="Nazwa na logo">
                <input
                  className={fieldClass}
                  maxLength={60}
                  value={l.title}
                  onChange={(e) => set({ title: e.target.value })}
                />
              </Field>
              <Field label="Podpis (opcjonalnie)">
                <input
                  className={fieldClass}
                  maxLength={75}
                  value={l.subtitle}
                  onChange={(e) => set({ subtitle: e.target.value })}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Krój pisma">
                  <select
                    className={fieldClass}
                    value={l.font}
                    onChange={(e) => set({ font: e.target.value as LogoSettings["font"] })}
                  >
                    <option value="display">Cormorant Garamond</option>
                    <option value="sans">Manrope</option>
                    <option value="classic">Georgia / szeryfowy</option>
                  </select>
                </Field>
                <Field label="Grubość liter">
                  <select
                    className={fieldClass}
                    value={l.weight}
                    onChange={(e) => set({ weight: Number(e.target.value) })}
                  >
                    {["Regular", "Medium", "SemiBold", "Bold"].map((w, i) => (
                      <option key={w} value={400 + i * 100}>
                        {w}
                      </option>
                    ))}
                  </select>
                </Field>
                {slider("size", "Rozmiar nazwy", 16, 46)}
                {slider("spacing", "Odstęp liter", -5, 12)}
                {l.subtitle.trim() && (
                  <>
                    {slider("subSize", "Rozmiar podpisu", 8, 16)}
                    {slider("gap", "Odstęp między wierszami", 0, 14)}
                  </>
                )}
                {(["color", "accent"] as const).map((k) => (
                  <Field key={k} label={k === "color" ? "Kolor nazwy" : "Kolor podpisu"}>
                    <input
                      type="color"
                      className="h-11 w-full cursor-pointer rounded-lg border border-[#dcded6] p-1"
                      value={l[k]}
                      onChange={(e) => set({ [k]: e.target.value })}
                    />
                  </Field>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={l.uppercase}
                  onChange={(e) => set({ uppercase: e.target.checked })}
                />
                Nazwa wielkimi literami
              </label>
              <button
                type="button"
                className={subtleButton}
                onClick={() =>
                  onChange({
                    ...DEFAULT_LOGO,
                    title: l.title,
                    subtitle: l.subtitle,
                    url: l.url,
                    alt: l.alt,
                    width: l.width,
                    height: l.height,
                    contain: l.contain,
                  })
                }
              >
                Przywróć domyślny styl
              </button>
            </>
          ) : (
            <>
              <Field
                label="Adres grafiki"
                hint="Wklej bezpośredni adres HTTPS lub ścieżkę z katalogu public, np. /logo.webp."
              >
                <input
                  className={fieldClass}
                  value={l.url}
                  maxLength={2048}
                  placeholder="https://…"
                  onChange={(e) => set({ url: e.target.value })}
                />
              </Field>
              <Field label="Tekst alternatywny">
                <input
                  className={fieldClass}
                  maxLength={120}
                  value={l.alt}
                  onChange={(e) => set({ alt: e.target.value })}
                />
              </Field>
              {slider("width", "Szerokość", 30, 320)}
              {slider("height", "Wysokość", 16, 76)}
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={l.contain}
                  onChange={(e) => set({ contain: e.target.checked })}
                />
                Zachowaj proporcje w podanych wymiarach
              </label>
            </>
          )}
        </div>
        <div className="min-w-0 space-y-3 xl:sticky xl:top-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Podgląd</h3>
            <div className="flex gap-2">
              {(
                [
                  ["Komputer", TbDeviceDesktop, false],
                  ["Telefon", TbDeviceMobile, true],
                ] as const
              ).map(([label, Icon, isMobile]) => (
                <button
                  key={label}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-pressed={mobile === isMobile}
                  className={mobile === isMobile ? primaryButton : subtleButton}
                  onClick={() => setMobile(isMobile)}
                >
                  <Icon size={19} />
                </button>
              ))}
            </div>
          </div>
          <div className="flex min-h-40 items-center justify-center rounded-xl bg-[#14231d] p-4">
            <div className={"min-w-0 max-w-full " + (mobile ? "w-[220px]" : "w-[320px]")}>
              <SiteLogo key={l.url} logo={l} preview={mobile ? "mobile" : "desktop"} />
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[#526356]">
            Logo dopasuje się do miejsca obok menu. Jeśli grafika się nie wczyta, pojawi się wersja tekstowa.
          </p>
        </div>
      </fieldset>
    </section>
  );
}
