import { dateInTimeZone } from "@/lib/dates";
import { formatNumber, formatShortDate } from "@/lib/format";
import { HIGH_FACTOR, LOW_FACTOR, viewTone, type CrossNetworkRow, type NetworkVideoStats, type ViewTone } from "@/lib/metrics/cross-network";
import type { AccountPlatform } from "@/lib/oauth/types";

const COLUMNS: { platform: AccountPlatform; label: string }[] = [
  { platform: "youtube", label: "YouTube" },
  { platform: "instagram", label: "Instagram" },
  { platform: "facebook", label: "Facebook" },
  { platform: "tiktok", label: "TikTok" },
];

/** Traffic-light tints, readable in light and dark mode; the legend and each cell's title spell them out. */
const TONES: Record<ViewTone, { cell: string; swatch: string; label: string }> = {
  high: { cell: "bg-emerald-500/20 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-100", swatch: "bg-emerald-500/60", label: "Le fue muy bien" },
  normal: { cell: "bg-amber-400/25 text-amber-950 dark:bg-amber-400/20 dark:text-amber-100", swatch: "bg-amber-400/70", label: "Normal" },
  low: { cell: "bg-red-500/20 text-red-900 dark:bg-red-500/25 dark:text-red-100", swatch: "bg-red-500/60", label: "Le fue mal" },
};

const SHOWN = 15;

function Row({ row, typical, timeZone }: { row: CrossNetworkRow; typical: Partial<Record<AccountPlatform, number | null>>; timeZone: string }) {
  return (
    <tr className="border-b last:border-0">
      <td className="max-w-[28rem] py-2 pr-3 text-left">{row.title}</td>
      <td className="px-3 py-2 text-right whitespace-nowrap text-muted-foreground">
        {row.publishedAt ? formatShortDate(dateInTimeZone(new Date(row.publishedAt), timeZone)) : "—"}
      </td>
      {COLUMNS.map(({ platform, label }) => {
        const views = row.views[platform];
        if (views === undefined) {
          return (
            <td key={platform} className="px-1 py-1 text-right text-muted-foreground">
              <span className="block px-2 py-1">—</span>
            </td>
          );
        }
        const tone = viewTone(views, typical[platform] ?? null);
        const style = tone ? TONES[tone] : null;
        return (
          <td key={platform} className="px-1 py-1 text-right">
            <span
              className={`block rounded-md px-2 py-1 tabular-nums ${style?.cell ?? ""}`}
              title={style ? `${label}: ${style.label.toLowerCase()} (típico ${formatNumber(typical[platform] ?? null)})` : undefined}
            >
              {formatNumber(views)}
              {style ? <span className="sr-only">, {style.label.toLowerCase()}</span> : null}
            </span>
          </td>
        );
      })}
      <td className="py-2 pl-3 text-right font-semibold tabular-nums">{formatNumber(row.total)}</td>
    </tr>
  );
}

/**
 * The same video in every network, each count tinted against that network's
 * typical (median) short: green from 1.5× up, red under half, yellow between.
 */
export function CrossNetworkTable({ rows, stats, timeZone }: { rows: CrossNetworkRow[]; stats: Partial<Record<AccountPlatform, NetworkVideoStats>>; timeZone: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Todavía no hay videos con vistas.</p>;
  const typical = Object.fromEntries(COLUMNS.map(({ platform }) => [platform, stats[platform]?.typical ?? null])) as Partial<Record<AccountPlatform, number | null>>;

  const table = (list: CrossNetworkRow[]) => (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            <th className="py-2 pr-3 text-left font-medium">Video</th>
            <th className="px-3 py-2 text-right font-medium">Publicado</th>
            {COLUMNS.map(({ platform, label }) => (
              <th key={platform} className="px-3 py-2 text-right font-medium">
                {label}
              </th>
            ))}
            <th className="py-2 pl-3 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {list.map((row) => (
            <Row key={row.key} row={row} typical={typical} timeZone={timeZone} />
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <ul aria-label="Colores" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className={`size-3 rounded-sm ${TONES.high.swatch}`} />
          Verde: {HIGH_FACTOR}× o más de lo típico en esa red
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className={`size-3 rounded-sm ${TONES.normal.swatch}`} />
          Amarillo: dentro de lo normal
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className={`size-3 rounded-sm ${TONES.low.swatch}`} />
          Rojo: menos de la {LOW_FACTOR === 0.5 ? "mitad" : `${LOW_FACTOR}×`} de lo típico
        </li>
      </ul>
      {table(rows.slice(0, SHOWN))}
      {rows.length > SHOWN ? (
        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground">Ver los {rows.length} videos</summary>
          <div className="mt-3">{table(rows)}</div>
        </details>
      ) : null}
    </div>
  );
}
