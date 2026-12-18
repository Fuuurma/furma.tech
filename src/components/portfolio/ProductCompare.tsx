"use client";

import { useState } from "react";
import {
  COMPARE_CONTACT_HREF,
  COMPARE_LIMIT,
  PRODUCT_COMPARE_ROWS,
  selectedCompareRows,
  toggleCompareSelection,
  type ProductCompareRow,
} from "@/lib/product-compare";

const HEAD_CLASS =
  "border-t border-foreground/10 py-3 pr-4 text-left align-top font-mono text-label uppercase tracking-[0.12em] text-foreground/70";

const NAME_CLASS =
  "border-t border-foreground/10 px-3 py-3 text-left align-top font-sans text-small font-medium leading-snug text-foreground";

const CELL_CLASS =
  "border-t border-foreground/10 px-3 py-3 align-top text-small leading-snug text-foreground/75";

const DOOR_CLASS =
  "inline-flex min-h-[44px] items-center gap-1 font-mono text-meta uppercase tracking-[0.12em] text-foreground underline underline-offset-4 transition-colors hover:text-foreground/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";

const QUIET_CLASS =
  "font-mono text-label uppercase tracking-[0.12em] text-foreground/70";

const ATTRIBUTE_CLASS =
  "border-t border-foreground/10 py-3 pr-4 text-left align-top font-mono text-label uppercase tracking-[0.12em] text-foreground/70";

export function CompareTable({
  rows,
}: {
  rows: readonly ProductCompareRow[];
}) {
  if (rows.length === 0) return null;

  const width = rows.length > 1 ? "min-w-[32rem]" : "min-w-0";

  return (
    <div className="mt-8 overflow-x-auto">
      <table className={`w-full ${width} border-collapse text-left`}>
        <caption className="sr-only">Selected products side by side</caption>
        <thead>
          <tr>
            <th scope="col" className={HEAD_CLASS}>
              <span className="sr-only">Attribute</span>
            </th>
            {rows.map((row) => (
              <th key={row.id} scope="col" className={NAME_CLASS}>
                {row.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Status
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                {row.status}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Example
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                {row.exampleHref ? (
                  <a href={row.exampleHref} className={DOOR_CLASS}>
                    Try the example <span aria-hidden="true">→</span>
                  </a>
                ) : (
                  <span className={QUIET_CLASS}>No example yet</span>
                )}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Live beta
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                {row.liveHref ? (
                  <a
                    href={row.liveHref}
                    target="_blank"
                    rel="noreferrer"
                    className={DOOR_CLASS}
                  >
                    Open the beta <span aria-hidden="true">↗</span>
                  </a>
                ) : (
                  <span className={QUIET_CLASS}>Not live yet</span>
                )}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Case page
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                <a href={row.caseHref} className={DOOR_CLASS}>
                  Read the case <span aria-hidden="true">→</span>
                </a>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className={ATTRIBUTE_CLASS}>
              Start something
            </th>
            {rows.map((row) => (
              <td key={row.id} className={CELL_CLASS}>
                <a href={COMPARE_CONTACT_HREF} className={DOOR_CLASS}>
                  Contact <span aria-hidden="true">→</span>
                </a>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function ProductCompare() {
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [refused, setRefused] = useState(false);
  const rows = selectedCompareRows(selected);

  function toggle(id: string) {
    const next = toggleCompareSelection(selected, id);
    setSelected(next.selected);
    setRefused(next.refused);
  }

  return (
    <section
      aria-labelledby="product-compare-title"
      className="bg-background px-6 py-12 text-foreground md:px-12 md:py-16"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="product-compare-title" className="plastic-label m-0">
          Compare products
        </h2>
        <p className="m-0 font-mono text-label text-foreground/70">
          Choose up to three products.
        </p>
      </div>

      <ul className="m-0 mt-5 grid list-none grid-cols-1 gap-0 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {PRODUCT_COMPARE_ROWS.map((row) => {
          const checked = selected.includes(row.id);
          return (
            <li key={row.id} className="border-t border-foreground/10">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 py-3 pr-4">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(row.id)}
                  className="h-4 w-4 shrink-0 accent-foreground"
                />
                <span className="font-sans text-small text-foreground">
                  {row.name}
                </span>
                <span className="ml-auto font-mono text-label uppercase tracking-[0.12em] text-foreground/70">
                  {row.status}
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <p
        role="status"
        aria-live="polite"
        className={`m-0 mt-3 min-h-[1.5em] font-mono text-meta ${
          refused ? "text-foreground" : "text-foreground/70"
        }`}
      >
        {refused
          ? "Pick up to three"
          : `${selected.length} of ${COMPARE_LIMIT} selected`}
      </p>

      <CompareTable rows={rows} />
    </section>
  );
}
