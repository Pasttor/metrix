import { formatNumber } from "@/lib/format";
import type { CrossNetworkRow, GeneralTotals } from "@/lib/metrics/cross-network";

const LIST = new Intl.ListFormat("es", { style: "long", type: "conjunction" });
const NETWORK_WORDS = ["ninguna red", "tu única red", "las dos redes", "las tres redes", "las cuatro redes"];

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      {note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
    </div>
  );
}

/** Everything at once: followers across networks, views in the period and the video that did best overall. */
export function GeneralCard({ totals, top, days }: { totals: GeneralTotals; top: CrossNetworkRow | null; days: number }) {
  if (totals.networks === 0) return null;
  const networkWords = NETWORK_WORDS[totals.networks] ?? `tus ${totals.networks} redes`;
  const viewNetworks = totals.viewNetworks.length > 0 ? LIST.format(totals.viewNetworks) : null;
  const change = totals.followersChange;

  return (
    <section aria-label="Resumen general" className="flex flex-col gap-4 rounded-xl border bg-card p-4">
      <h2 className="font-semibold">General</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label="Seguidores en todas las redes"
          value={formatNumber(totals.followers)}
          note={change === null ? undefined : `${change > 0 ? "+" : change < 0 ? "−" : ""}${formatNumber(Math.abs(change))} en ${days} días`}
        />
        <Stat label={`Vistas en ${days} días`} value={formatNumber(totals.views)} note={viewNetworks ? `En ${viewNetworks}` : undefined} />
        <Stat label="Video con más vistas entre redes" value={top ? formatNumber(top.total) : "—"} note={top ? top.title : undefined} />
      </div>
      <p className="text-sm text-muted-foreground">
        {viewNetworks && totals.views !== null ? (
          <>
            En los últimos {days} días tus videos sumaron <strong className="text-foreground tabular-nums">{formatNumber(totals.views)}</strong> vistas en{" "}
            {viewNetworks}
            {totals.followers !== null ? (
              <>
                , y {networkWords} juntan <strong className="text-foreground tabular-nums">{formatNumber(totals.followers)}</strong> seguidores
              </>
            ) : null}
            .
          </>
        ) : totals.followers !== null ? (
          <>
            {networkWords.charAt(0).toUpperCase() + networkWords.slice(1)} juntan <strong className="text-foreground tabular-nums">{formatNumber(totals.followers)}</strong> seguidores.
          </>
        ) : null}{" "}
        {top ? (
          <>
            El video que más vistas sumó entre todas las redes fue «<span className="text-foreground">{top.title}</span>», con{" "}
            <strong className="text-foreground tabular-nums">{formatNumber(top.total)}</strong>.
          </>
        ) : null}
      </p>
    </section>
  );
}
