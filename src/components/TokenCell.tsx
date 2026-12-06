/* eslint-disable @next/next/no-img-element */
export function TokenCell({ image, symbol, name, sub }: { image?: string | null; symbol: string; name?: string; sub?: string }) {
  return (
    <div className="token">
      {image ? <img src={image} alt="" /> : <span className="tk-ph">{(symbol || "?").slice(0, 3).toUpperCase()}</span>}
      <div style={{ minWidth: 0 }}>
        <div className="sym">{symbol}</div>
        {(name || sub) && <div className="nm">{sub || name}</div>}
      </div>
    </div>
  );
}

export function Spark({ points, width = 120, height = 32, color }: { points: number[]; width?: number; height?: number; color?: string }) {
  if (!points || points.length < 2) return <svg width={width} height={height} />;
  const min = Math.min(...points), max = Math.max(...points);
  const span = max - min || 1;
  const d = points
    .map((p, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * width).toFixed(1)},${(height - ((p - min) / span) * (height - 4) - 2).toFixed(1)}`)
    .join(" ");
  const c = color || (points[points.length - 1] >= points[0] ? "var(--text)" : "var(--muted)");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <path d={d} fill="none" stroke={c} strokeWidth="1.5" />
    </svg>
  );
}
