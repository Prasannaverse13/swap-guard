// Halftone point field shaped like a shield. Dots fade in from the center (CSS delay by distance).
const W = 1200, H = 760, STEP = 14;

// Shield outline as a polygon, centred in the viewBox.
const SHIELD: [number, number][] = (() => {
  const cx = W / 2, top = 60, bottom = 730, hw = 290;
  const pts: [number, number][] = [[cx, top], [cx + hw, top + 70], [cx + hw, top + 330]];
  for (let t = 0; t <= 1; t += 0.1) {
    // right side curve down to the point
    const x = cx + hw * Math.cos((t * Math.PI) / 2);
    const y = top + 330 + (bottom - top - 330) * Math.sin((t * Math.PI) / 2);
    pts.push([x, y]);
  }
  for (let t = 1; t >= 0; t -= 0.1) {
    const x = cx - hw * Math.cos((t * Math.PI) / 2);
    const y = top + 330 + (bottom - top - 330) * Math.sin((t * Math.PI) / 2);
    pts.push([x, y]);
  }
  pts.push([cx - hw, top + 330], [cx - hw, top + 70]);
  return pts;
})();

function inside(x: number, y: number) {
  let c = false;
  for (let i = 0, j = SHIELD.length - 1; i < SHIELD.length; j = i++) {
    const [xi, yi] = SHIELD[i], [xj, yj] = SHIELD[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function PointField() {
  const cx = W / 2, cy = 400;
  const dots: { x: number; y: number; r: number; o: number; d: number }[] = [];
  for (let y = 40; y < H; y += STEP) {
    for (let x = 20; x < W; x += STEP) {
      const px = x + ((Math.round(y / STEP) % 2) * STEP) / 2;
      if (!inside(px, y)) continue;
      const dist = Math.hypot(px - cx, y - cy);
      const k = Math.min(1, dist / 360);
      dots.push({ x: px, y, r: 0.8 + (1 - k) * 1.5, o: 0.05 + (1 - k) * 0.17, d: dist / 360 });
    }
  }
  return (
    <svg className="signin-art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <g fill="#f2f2f0">
        {dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.r.toFixed(2)} style={{ ["--o" as string]: d.o.toFixed(3), animationDelay: `${(d.d * 1.1).toFixed(2)}s` } as React.CSSProperties} />
        ))}
      </g>
    </svg>
  );
}
