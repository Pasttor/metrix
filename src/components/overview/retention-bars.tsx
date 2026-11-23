import Link from "next/link";
import { formatPercent } from "@/lib/format";
import type { RetentionItem } from "@/lib/metrics/cross-network";

/** One bar per video, 0–100 %, in the order given (best first). */
function Bars({ items, empty }: { items: RetentionItem[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
          {item.href ? (
            <Link href={item.href} className="min-w-0 hover:underline">
              {item.title}
            </Link>
          ) : (
            <span className="min-w-0">{item.title}</span>
          )}
          <span className="font-medium tabular-nums">{formatPercent(item.value)}</span>
          <span aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-chart-1" style={{ width: `${Math.min(Math.max(item.value, 0), 100)}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** How long people stay: YouTube's average % watched and Instagram's 3-second skip rate, per video. */
export function RetentionBars({ youtube, instagram }: { youtube: RetentionItem[]; instagram: RetentionItem[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-col gap-0.5">
          <h3 className="font-semibold">YouTube · % del short visto en promedio</h3>
          <p className="text-xs text-muted-foreground">Más es mejor. Solo los shorts que ya tienen este dato en Metrix.</p>
        </div>
        <Bars items={youtube} empty="Todavía no hay shorts con este dato." />
      </div>
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
        <div className="flex flex-col gap-0.5">
          <h3 className="font-semibold">Instagram · tasa de salto</h3>
          <p className="text-xs text-muted-foreground">% de gente que deslizó en los primeros 3 segundos. Menos es mejor. Reels con 100 vistas o más.</p>
        </div>
        <Bars items={instagram} empty="Todavía no hay reels con este dato." />
      </div>
    </div>
  );
}
