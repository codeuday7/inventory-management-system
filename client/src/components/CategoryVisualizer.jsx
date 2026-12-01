/**
 * Stock by Category Centerpiece Visualizer
 * Left (65%): 3D Isometric Glowing Stacked-Cube SVG visualizer with leader-line callouts
 * Right (35%): Vertical Glowing Stacked Bar Chart (Violet -> Cyan -> Amber)
 */

const PALETTE = [
  { stroke: '#22D3EE', top: 'rgba(34,211,238,0.34)', left: 'rgba(34,211,238,0.18)', right: 'rgba(34,211,238,0.10)', hex: '#22D3EE' },
  { stroke: '#F59E0B', top: 'rgba(245,158,11,0.34)', left: 'rgba(245,158,11,0.18)', right: 'rgba(245,158,11,0.10)', hex: '#F59E0B' },
  { stroke: '#A855F7', top: 'rgba(168,85,247,0.34)', left: 'rgba(168,85,247,0.18)', right: 'rgba(168,85,247,0.10)', hex: '#A855F7' },
  { stroke: '#10B981', top: 'rgba(16,185,129,0.34)', left: 'rgba(16,185,129,0.18)', right: 'rgba(16,185,129,0.10)', hex: '#10B981' },
];

function IsoCube({ cx, cy, w = 26, h = 14, depth = 15, palette }) {
  const top = `${cx},${cy - h} ${cx + w},${cy} ${cx},${cy + h} ${cx - w},${cy}`;
  const left = `${cx - w},${cy} ${cx},${cy + h} ${cx},${cy + h + depth} ${cx - w},${cy + depth}`;
  const right = `${cx},${cy + h} ${cx + w},${cy} ${cx + w},${cy + depth} ${cx},${cy + h + depth}`;

  return (
    <g>
      <polygon points={left} fill={palette.left} stroke={palette.stroke} strokeWidth="1" />
      <polygon points={right} fill={palette.right} stroke={palette.stroke} strokeWidth="1" />
      <polygon points={top} fill={palette.top} stroke={palette.stroke} strokeWidth="1.2" />
    </g>
  );
}

export default function CategoryVisualizer({ categories = [], isAdmin = false }) {
  if (!categories || categories.length === 0) {
    return (
      <div style={{ padding: '32px 12px', textAlign: 'center', color: 'var(--text-muted)' }}>
        No active categories with stock yet. Create a category and add products to see spatial telemetry.
      </div>
    );
  }

  const totalUnits = categories.reduce((sum, c) => sum + (c.totalUnits || 0), 0);
  const topCategories = [...categories]
    .sort((a, b) => (b.totalUnits || 0) - (a.totalUnits || 0))
    .slice(0, 4);

  const maxUnits = Math.max(1, ...topCategories.map((c) => c.totalUnits || 0));

  // Wide 480x240 viewBox: stacks centered, callout labels anchored cleanly at left/right margins.
  // lineY sits strictly BETWEEN the category name (lineY - 6) and the unit/percent text (lineY + 13).
  const slots = [
    { cx: 165, baseY: 168, labelX: 16, anchor: 'start', lineEndX: 112, lineY: 44 },
    { cx: 245, baseY: 132, labelX: 464, anchor: 'end', lineEndX: 355, lineY: 36 },
    { cx: 325, baseY: 168, labelX: 464, anchor: 'end', lineEndX: 365, lineY: 196 },
    { cx: 245, baseY: 204, labelX: 16, anchor: 'start', lineEndX: 112, lineY: 196 },
  ];

  return (
    <div className="category-viz-grid">
      {/* Left 65%: 3D Isometric Stacked-Cube Visualizer */}
      <div
        style={{
          background: 'rgba(7, 11, 16, 0.55)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '12px',
          padding: '10px',
        }}
      >
        <svg
          viewBox="0 0 480 240"
          width="100%"
          style={{ height: 'auto', display: 'block', maxHeight: 240 }}
          role="img"
          aria-label="3D Isometric Stock by Category"
        >
          {/* Subtle Isometric Grid Floor */}
          <line x1="90" y1="192" x2="390" y2="192" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
          <line x1="115" y1="150" x2="365" y2="150" stroke="rgba(255,255,255,0.04)" strokeDasharray="3 4" />

          {topCategories.map((cat, idx) => {
            const palette = PALETTE[idx % PALETTE.length];
            const slot = slots[idx];
            const units = cat.totalUnits || 0;
            const pct = totalUnits > 0 ? Math.round((units / totalUnits) * 100) : 0;
            const cubeCount = Math.max(1, Math.min(4, Math.ceil((units / maxUnits) * 4)));
            const topCubeY = slot.baseY - (cubeCount - 1) * 17;

            return (
              <g key={cat.categoryId || cat.categoryName}>
                {Array.from({ length: cubeCount }, (_, cIdx) => (
                  <IsoCube
                    key={cIdx}
                    cx={slot.cx}
                    cy={slot.baseY - cIdx * 17}
                    palette={palette}
                  />
                ))}

                {/* Leader line: from top cube up/down to lineY, then horizontally to label edge */}
                <polyline
                  points={`${slot.cx},${topCubeY - 14} ${slot.cx},${slot.lineY} ${slot.lineEndX},${slot.lineY}`}
                  fill="none"
                  stroke={palette.stroke}
                  strokeOpacity="0.55"
                  strokeWidth="1"
                />
                <circle cx={slot.cx} cy={topCubeY - 14} r="2.5" fill={palette.hex} />

                {/* Category Name strictly ABOVE the horizontal leader line */}
                <text
                  x={slot.labelX}
                  y={slot.lineY - 6}
                  textAnchor={slot.anchor}
                  fill="#F1F5F9"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Inter, sans-serif"
                >
                  {cat.categoryName}
                </text>

                {/* Unit & Percentage strictly BELOW the horizontal leader line */}
                <text
                  x={slot.labelX}
                  y={slot.lineY + 13}
                  textAnchor={slot.anchor}
                  fill={palette.hex}
                  fontSize="10.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {units}u ({pct}%)
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Right 35%: Vertical Glowing Stacked Bar Chart */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-around',
            height: 170,
            padding: '14px 10px 8px',
            background: 'rgba(7, 11, 16, 0.55)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '12px',
          }}
        >
          {topCategories.map((cat, idx) => {
            const palette = PALETTE[idx % PALETTE.length];
            const units = cat.totalUnits || 0;
            const heightPct = Math.max(12, Math.round((units / maxUnits) * 100));

            return (
              <div
                key={cat.categoryId || cat.categoryName}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  height: '100%',
                  justifyContent: 'flex-end',
                  flex: 1,
                }}
              >
                <span className="mono" style={{ fontSize: '0.72rem', color: palette.hex }}>
                  {units}
                </span>
                <div
                  style={{
                    width: 24,
                    height: `${heightPct}%`,
                    borderRadius: '6px 6px 2px 2px',
                    background: `linear-gradient(180deg, ${palette.hex} 0%, rgba(168,85,247,0.35) 100%)`,
                    boxShadow: `0 0 14px ${palette.top}`,
                    border: `1px solid ${palette.stroke}`,
                  }}
                />
                <span
                  style={{
                    fontSize: '0.68rem',
                    color: 'var(--text-secondary)',
                    maxWidth: 64,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                  title={cat.categoryName}
                >
                  {cat.categoryName}
                </span>
              </div>
            );
          })}
        </div>

        {/* Compact Legend */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {topCategories.map((cat, idx) => {
            const palette = PALETTE[idx % PALETTE.length];
            return (
              <div
                key={cat.categoryId || cat.categoryName}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.75rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: palette.hex }} />
                  {cat.categoryName} ({cat.productCount})
                </span>
                <span className="mono" style={{ color: 'var(--text-primary)' }}>
                  {isAdmin && cat.purchaseValue !== undefined
                    ? `${cat.purchaseValue.toFixed(2)}`
                    : `${cat.totalUnits} u`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
