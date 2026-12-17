"use client";
import type { ServiceBlock, ServiceBlockEntry } from "@/lib/offer/service-catalog";
import { SERVICE_BLOCK_KINDS, SERVICE_BLOCK_ICONS } from "@/lib/offer/service-catalog";
import { Field, fieldClass, subtleButton } from "@/components/ui/admin-fields";
const labels: Record<ServiceBlock["kind"], string> = {
  text: "Wprowadzenie / tekst",
  photo: "Zdjęcie i tekst",
  steps: "Etapy procesu",
  notice: "Ważna informacja",
  cards: "Karty informacyjne",
  gallery: "Galeria zdjęć",
  catalog: "Katalog wyposażenia",
  checklist: "Lista zakresu pomocy",
  faq: "Pytania i odpowiedzi",
  documents: "Dokumenty",
  related: "Powiązane usługi",
  contact: "Kontaktowe CTA",
};
const iconLabels: Record<(typeof SERVICE_BLOCK_ICONS)[number], string> = {
  heart: "Wsparcie",
  file: "Dokument",
  flower: "Kwiat",
  phone: "Telefon",
  truck: "Transport",
  box: "Wyposażenie",
  check: "Potwierdzenie",
  clock: "Czas",
  location: "Lokalizacja",
  info: "Informacja",
};
const entryKinds: ServiceBlock["kind"][] = ["cards", "steps", "gallery", "catalog", "checklist", "faq"];
const emptyEntry = (): ServiceBlockEntry => ({ title: "", description: "", imageUrl: "", imageAlt: "" });
const newBlock = (kind: ServiceBlock["kind"]): ServiceBlock => ({
  id: `sekcja-${crypto.randomUUID()}`,
  kind,
  title: "",
  text: "",
  imageUrl: "",
  imageAlt: "",
  items: [],
  ...(entryKinds.includes(kind) ? { entries: [] } : {}),
  tone: "ivory",
});
export default function ServiceBlocksEditor({
  blocks,
  onChange,
}: {
  blocks: ServiceBlock[];
  onChange: (b: ServiceBlock[]) => void;
}) {
  const update = (i: number, patch: Partial<ServiceBlock>) =>
    onChange(blocks.map((b, j) => (i === j ? { ...b, ...patch } : b)));
  const move = (i: number, delta: number) => {
    const copy = [...blocks],
      j = i + delta;
    if (j < 0 || j >= copy.length) return;
    [copy[i], copy[j]] = [copy[j], copy[i]];
    onChange(copy);
  };
  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-[#59695d]">
        Opcjonalne moduły podstrony. Puste moduły nie pojawiają się publicznie. Podstawowy opis, zakres i FAQ
        nadal korzystają z dotychczasowych pól. Moduły galerii, dokumentów i powiązań wykorzystują wybrane
        rekordy z zakładki Powiązania.
      </p>
      {blocks.map((b, i) => {
        const entries = b.entries ?? b.items.map((title) => ({ ...emptyEntry(), title }));
        const changeEntries = (next: ServiceBlockEntry[]) => update(i, { entries: next, items: [] });
        return (
          <div key={b.id} className="space-y-4 rounded-xl border border-[#e6dfd2] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="mr-auto">
                {i + 1}. {labels[b.kind]}
              </strong>
              <button
                type="button"
                className={subtleButton}
                aria-label="Przenieś sekcję wyżej"
                disabled={!i}
                onClick={() => move(i, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className={subtleButton}
                aria-label="Przenieś sekcję niżej"
                disabled={i === blocks.length - 1}
                onClick={() => move(i, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className={subtleButton}
                disabled={blocks.length >= 10}
                onClick={() =>
                  onChange([
                    ...blocks.slice(0, i + 1),
                    { ...structuredClone(b), id: `sekcja-${crypto.randomUUID()}` },
                    ...blocks.slice(i + 1),
                  ])
                }
              >
                Duplikuj
              </button>
              <button
                type="button"
                className={subtleButton}
                onClick={() => onChange(blocks.filter((x) => x.id !== b.id))}
              >
                Usuń
              </button>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={b.enabled !== false}
                onChange={(e) => update(i, { enabled: e.target.checked })}
              />{" "}
              Pokaż moduł
            </label>
            <Field label="Typ sekcji">
              <select
                className={fieldClass}
                value={b.kind}
                onChange={(e) => update(i, { kind: e.target.value as ServiceBlock["kind"] })}
              >
                {SERVICE_BLOCK_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {labels[kind]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Nadtytuł (opcjonalny)">
              <input
                className={fieldClass}
                maxLength={100}
                value={b.eyebrow ?? ""}
                onChange={(e) => update(i, { eyebrow: e.target.value })}
              />
            </Field>
            <Field label="Nagłówek">
              <input
                className={fieldClass}
                maxLength={180}
                value={b.title}
                onChange={(e) => update(i, { title: e.target.value })}
              />
            </Field>
            <Field label="Treść">
              <textarea
                rows={4}
                maxLength={4000}
                className={fieldClass}
                value={b.text}
                onChange={(e) => update(i, { text: e.target.value })}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tło">
                <select
                  className={fieldClass}
                  value={b.tone ?? "ivory"}
                  onChange={(e) => update(i, { tone: e.target.value as ServiceBlock["tone"] })}
                >
                  <option value="ivory">Kość słoniowa</option>
                  <option value="sand">Ciepły beż</option>
                  <option value="forest">Ciemna zieleń</option>
                </select>
              </Field>
              <Field label="Odstępy">
                <select
                  className={fieldClass}
                  value={b.density ?? "normal"}
                  onChange={(e) => update(i, { density: e.target.value as ServiceBlock["density"] })}
                >
                  <option value="normal">Standardowe</option>
                  <option value="compact">Kompaktowe</option>
                </select>
              </Field>
            </div>
            {b.kind === "photo" && (
              <>
                <Field label="Zdjęcie">
                  <input
                    className={fieldClass}
                    value={b.imageUrl}
                    onChange={(e) => update(i, { imageUrl: e.target.value })}
                  />
                </Field>
                <Field label="ALT zdjęcia">
                  <input
                    className={fieldClass}
                    value={b.imageAlt}
                    onChange={(e) => update(i, { imageAlt: e.target.value })}
                  />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Położenie zdjęcia">
                    <select
                      className={fieldClass}
                      value={b.imageSide ?? "left"}
                      onChange={(e) => update(i, { imageSide: e.target.value as ServiceBlock["imageSide"] })}
                    >
                      <option value="left">Lewa strona</option>
                      <option value="right">Prawa strona</option>
                    </select>
                  </Field>
                  <Field label="Kształt">
                    <select
                      className={fieldClass}
                      value={b.shape ?? "soft"}
                      onChange={(e) => update(i, { shape: e.target.value as ServiceBlock["shape"] })}
                    >
                      <option value="soft">Zaokrąglony</option>
                      <option value="arch">Łuk</option>
                    </select>
                  </Field>
                </div>
                {(
                  [
                    ["positionX", "Kadr poziomy"],
                    ["positionY", "Kadr pionowy"],
                  ] as const
                ).map(([k, label]) => (
                  <Field key={k} label={`${label} – ${b[k] ?? 50}%`}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={b[k] ?? 50}
                      onChange={(e) => update(i, { [k]: Number(e.target.value) })}
                      className="w-full accent-[#193027]"
                    />
                  </Field>
                ))}
              </>
            )}
            {entryKinds.includes(b.kind) && (
              <div className="space-y-3">
                <p className="text-sm font-bold">Elementy modułu</p>
                {entries.map((entry, j) => {
                  const edit = (patch: Partial<ServiceBlockEntry>) =>
                    changeEntries(entries.map((x, k) => (k === j ? { ...x, ...patch } : x)));
                  return (
                    <div key={j} className="space-y-2 rounded-lg border border-[#e6dfd2] bg-[#f7f3eb] p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mr-auto text-sm font-semibold">Element {j + 1}</span>
                        {[-1, 1].map((delta) => (
                          <button
                            type="button"
                            key={delta}
                            className={subtleButton}
                            disabled={j + delta < 0 || j + delta >= entries.length}
                            onClick={() => {
                              const next = [...entries];
                              [next[j], next[j + delta]] = [next[j + delta], next[j]];
                              changeEntries(next);
                            }}
                            aria-label={delta < 0 ? "Element wyżej" : "Element niżej"}
                          >
                            {delta < 0 ? "↑" : "↓"}
                          </button>
                        ))}
                        <button
                          type="button"
                          className={subtleButton}
                          onClick={() => changeEntries(entries.filter((_, k) => k !== j))}
                        >
                          Usuń
                        </button>
                      </div>
                      <Field label={b.kind === "faq" ? "Pytanie" : "Nazwa"}>
                        <input
                          className={fieldClass}
                          maxLength={180}
                          value={entry.title}
                          onChange={(e) => edit({ title: e.target.value })}
                        />
                      </Field>
                      <Field label={b.kind === "faq" ? "Odpowiedź" : "Opis"}>
                        <textarea
                          className={fieldClass}
                          rows={3}
                          maxLength={1500}
                          value={entry.description}
                          onChange={(e) => edit({ description: e.target.value })}
                        />
                      </Field>
                      {b.kind === "cards" && (
                        <Field label="Ikona">
                          <select
                            className={fieldClass}
                            value={entry.icon ?? "heart"}
                            onChange={(e) => edit({ icon: e.target.value as ServiceBlockEntry["icon"] })}
                          >
                            {SERVICE_BLOCK_ICONS.map((icon) => (
                              <option key={icon} value={icon}>
                                {iconLabels[icon]}
                              </option>
                            ))}
                          </select>
                        </Field>
                      )}
                      {["cards", "gallery", "catalog"].includes(b.kind) && (
                        <>
                          <Field label="Zdjęcie (opcjonalne)">
                            <input
                              className={fieldClass}
                              value={entry.imageUrl}
                              onChange={(e) => edit({ imageUrl: e.target.value })}
                            />
                          </Field>
                          <Field label="ALT zdjęcia">
                            <input
                              className={fieldClass}
                              value={entry.imageAlt}
                              onChange={(e) => edit({ imageAlt: e.target.value })}
                            />
                          </Field>
                        </>
                      )}
                    </div>
                  );
                })}
                <button
                  type="button"
                  className={subtleButton}
                  disabled={entries.length >= 12}
                  onClick={() => changeEntries([...entries, emptyEntry()])}
                >
                  Dodaj element
                </button>
              </div>
            )}
          </div>
        );
      })}
      <button
        type="button"
        className={subtleButton}
        disabled={blocks.length >= 10}
        onClick={() => onChange([...blocks, newBlock("text")])}
      >
        Dodaj sekcję
      </button>
    </div>
  );
}
