"use client";
import { useState } from "react";
import Image from "next/image";
import { TbSearch, TbPhoto, TbCheck } from "react-icons/tb";
import { fieldClass, primaryButton, subtleButton } from "@/components/ui/admin-fields";
import type { ImageSeo, SeoImageUse, SeoRecord } from "@/lib/seo/registry-types";
import { Metric, Panel, Status } from "./shared";
export type SaveImage = (key: string, value: ImageSeo | null, publish: boolean) => Promise<void>;
const inherited = (i: SeoImageUse) => ({ alt: i.alt, decorative: false });
export default function Images({
  images,
  records,
  save,
  selected,
  disabled,
}: {
  images: SeoImageUse[];
  records: Record<string, SeoRecord<ImageSeo>>;
  save: SaveImage;
  selected: string;
  disabled: boolean;
}) {
  const [q, setQ] = useState(""),
    [page, setPage] = useState(""),
    [filter, setFilter] = useState(""),
    [limit, setLimit] = useState(24),
    [edits, setEdits] = useState<Record<string, ImageSeo>>({}),
    [bulk, setBulk] = useState(false),
    [message, setMessage] = useState("");
  const read = (i: SeoImageUse) =>
    edits[i.key] ?? records[i.key]?.draft ?? records[i.key]?.published ?? inherited(i);
  const live = (i: SeoImageUse) => records[i.key]?.published ?? inherited(i);
  const missing = images.filter((i) => !live(i).decorative && !live(i).alt.trim()).length,
    decor = images.filter((i) => live(i).decorative).length;
  const options = [...new Set(images.flatMap((i) => i.paths))].sort();
  const list = images.filter(
    (i) =>
      (!selected || selected === i.key) &&
      (!page || i.paths.includes(page)) &&
      `${i.label} ${i.src} ${read(i).alt}`.toLowerCase().includes(q.toLowerCase()) &&
      (!filter ||
        (filter === "missing" && !live(i).decorative && !live(i).alt.trim()) ||
        (filter === "decorative" && live(i).decorative) ||
        (filter === "edited" && Boolean(edits[i.key])) ||
        (filter === "draft" &&
          records[i.key] &&
          JSON.stringify(records[i.key].draft) !== JSON.stringify(records[i.key].published))),
  );
  const clear = (key: string) =>
    setEdits((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  async function bulkSave(publish: boolean) {
    if (bulk || disabled) return;
    const entries = Object.entries(edits) as [string, ImageSeo][];
    if (!entries.length) return;
    setBulk(true);
    let ok = 0;
    try {
      for (const [key, val] of entries) {
        await save(key, val, publish);
        clear(key);
        ok++;
      }
      setMessage(`Zapisano ${ok} / ${entries.length} zdjęć.`);
    } catch {
      setMessage(`Zapisano ${ok} / ${entries.length}. Pozostałe zmiany zachowano w formularzu.`);
    } finally {
      setBulk(false);
    }
  }
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Rejestr obrazów" value={images.length} detail="Karty, moduły i fotografie" />
        <Metric
          label="Brak ALT"
          value={missing}
          detail="Opublikowane użycia wymagające opisu"
          tone={missing ? "warning" : "ok"}
        />
        <Metric label="Dekoracyjne" value={decor} detail="Świadomie oznaczone" />
        <Metric label="Zmienione" value={Object.keys(edits).length} detail="Niezapisane opisy" />
      </div>
      <Panel
        title="Zdjęcia i teksty alternatywne"
        description="Rejestr tworzony z aktualnych danych CMS. Tła hero, CTA, dekoracyjne okładki z tekstem i inne tła są pominięte."
      >
        <div className="grid gap-3 border-b border-[#e6e4dc] p-4 md:grid-cols-[1fr_200px_180px]">
          <label className="relative">
            <TbSearch className="absolute left-3 top-3.5 text-[#8b978c]" />
            <input
              aria-label="Szukaj zdjęcia"
              className={`${fieldClass} pl-9`}
              placeholder="Nazwa, ALT lub plik…"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setLimit(24);
              }}
            />
          </label>
          <select
            aria-label="Podstrona"
            className={fieldClass}
            value={page}
            onChange={(e) => {
              setPage(e.target.value);
              setLimit(24);
            }}
          >
            <option value="">Wszystkie podstrony</option>
            {options.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select
            aria-label="Stan ALT"
            className={fieldClass}
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setLimit(24);
            }}
          >
            <option value="">Wszystkie zdjęcia</option>
            <option value="missing">Brak ALT</option>
            <option value="decorative">Dekoracyjne</option>
            <option value="edited">Niezapisane</option>
            <option value="draft">Szkice</option>
          </select>
        </div>
        <div className="grid gap-4 p-4 xl:grid-cols-2 sm:p-6">
          {list.slice(0, limit).map((i) => {
            const v = read(i),
              pub = live(i);
            const change = (val: ImageSeo) => setEdits((prev) => ({ ...prev, [i.key]: val }));
            return (
              <article
                key={i.key}
                className="overflow-hidden rounded-xl border border-[#e6e4dc] bg-[#faf9f5] p-4"
              >
                <div className="flex items-start gap-4">
                  <div className="relative aspect-[4/3] w-[100px] shrink-0 overflow-hidden rounded-lg bg-[#e6e3d8] sm:w-[135px]">
                    <Image src={i.src} alt="" fill unoptimized sizes="135px" className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-[#193027]">{i.label}</p>
                    <p className="mt-1 break-all text-[11px] text-[#68756b]">{i.src}</p>
                    <p className="mt-1 text-xs text-[#68756b]">
                      {i.paths.slice(0, 3).join(" · ")}
                      {i.paths.length > 3 ? ` +${i.paths.length - 3}` : ""}
                    </p>
                    <div className="mt-2">
                      <Status value={pub.decorative ? "neutral" : pub.alt.trim() ? "ok" : "warning"}>
                        {pub.decorative ? "Dekoracyjny" : pub.alt.trim() ? "ALT opublikowany" : "Brak ALT"}
                      </Status>
                    </div>
                  </div>
                </div>
                <label className="mt-4 block text-xs font-semibold text-[#45564a]">
                  Tekst alternatywny
                  <textarea
                    className={`${fieldClass} mt-1.5`}
                    rows={2}
                    maxLength={300}
                    disabled={v.decorative || bulk}
                    value={v.alt}
                    onChange={(e) => change({ ...v, alt: e.target.value })}
                    placeholder="Opisz rzeczywistą zawartość zdjęcia"
                  />
                </label>
                <label className="mt-2 flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    className="accent-[#193027]"
                    checked={v.decorative}
                    disabled={bulk}
                    onChange={(e) => change({ ...v, decorative: e.target.checked })}
                  />{" "}
                  Obraz dekoracyjny (pusty ALT)
                </label>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    className={subtleButton}
                    disabled={disabled || bulk}
                    onClick={() =>
                      void save(i.key, null, true)
                        .then(() => clear(i.key))
                        .catch(() => {})
                    }
                  >
                    Dziedzicz
                  </button>
                  <button
                    type="button"
                    className={subtleButton}
                    disabled={disabled || bulk}
                    onClick={() =>
                      void save(i.key, v, false)
                        .then(() => clear(i.key))
                        .catch(() => {})
                    }
                  >
                    Szkic
                  </button>
                  <button
                    type="button"
                    className={primaryButton}
                    disabled={disabled || bulk}
                    onClick={() =>
                      void save(i.key, v, true)
                        .then(() => clear(i.key))
                        .catch(() => {})
                    }
                  >
                    <TbCheck /> Opublikuj
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        {!list.length && (
          <div className="p-10 text-center text-sm text-[#68756b]">
            <TbPhoto size={28} className="mx-auto mb-2" />
            Brak zdjęć dla wybranych filtrów.
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e6e4dc] p-4 text-xs text-[#68756b]">
          <span>
            {Math.min(limit, list.length)} / {list.length} użyć
          </span>
          {list.length > limit && (
            <button className={subtleButton} type="button" onClick={() => setLimit((n) => n + 24)}>
              Pokaż więcej
            </button>
          )}
        </div>
      </Panel>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6e4dc] bg-[#f7f6f1] p-4 shadow-lg">
        <span className="text-xs text-[#68756b]">
          {message || `${Object.keys(edits).length} niezapisanych opisów`}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            className={subtleButton}
            disabled={bulk || disabled || !Object.keys(edits).length}
            onClick={() => void bulkSave(false)}
          >
            Zapisz zmienione szkice
          </button>
          <button
            type="button"
            className={primaryButton}
            disabled={bulk || disabled || !Object.keys(edits).length}
            onClick={() => void bulkSave(true)}
          >
            Opublikuj zmienione
          </button>
        </div>
      </div>
    </div>
  );
}
