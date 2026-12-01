import { useState } from 'react';

/**
 * 14-Day Stock Velocity Dual-Line/Area SVG Chart + Top Movers (30d)
 * Stock In: Cyan (#22D3EE) | Stock Out: Amber (#F59E0B)
 */
export default function VelocityChart({ velocity14d = [], topMovingProducts = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  const width = 460;
  const height = 170;
  const padX = 24;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const maxVal = Math.max(
    1,
    ...velocity14d.map((d) => Math.max(d.stockIn || 0, d.stockOut || 0))
  );

  const getX = (idx) => {
    if (velocity14d.length <= 1) return padX;
    return padX + (idx / (velocity14d.length - 1)) * innerW;
  };

  const getY = (val) => padY + innerH - (val / maxVal) * innerH;

  const buildPath = (key) =>
    velocity14d
      .map((d, idx) => `${idx === 0 ? 'M' : 'L'}${getX(idx).toFixed(1)},${getY(d[key] || 0).toFixed(1)}`)
      .join(' ');

  const buildArea = (key) => {
    if (velocity14d.length === 0) return '';
    const line = buildPath(key);
    const lastX = getX(velocity14d.length - 1).toFixed(1);
    const firstX = getX(0).toFixed(1);
    const baseY = (padY + innerH).toFixed(1);
    return `${line} L${lastX},${baseY} L${firstX},${baseY} Z`;
  };

  const hovered = hoverIdx !== null ? velocity14d[hoverIdx] : null;

  return (
    <div className="category-viz-grid" style={{ alignItems: 'stretch' }}>
      {/* Left 65%: 14-Day Dual-Line Velocity Chart */}
      <div
        style={{
          background: 'rgba(7, 11, 16, 0.55)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 12,
          padding: '12px 14px',
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <div style={{ display: 'flex', gap: 14, fontSize: '0.75rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--cyan)' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--cyan)' }} />
              Stock In
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--amber)' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--amber)' }} />
              Stock Out
            </span>
          </div>
          {hovered && (
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-primary)' }}>
              {hovered.date}: <span style={{ color: 'var(--cyan)' }}>+{hovered.stockIn}</span> /{' '}
              <span style={{ color: 'var(--amber)' }}>-{hovered.stockOut}</span>
            </span>
          )}
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ height: 'auto', display: 'block', maxHeight: 190 }}>
          <defs>
            <linearGradient id="velInGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="velOutGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </linearGradient>
          </defs>

          <line x1={padX} y1={padY + innerH} x2={width - padX} y2={padY + innerH} stroke="rgba(255,255,255,0.08)" />
          <line x1={padX} y1={padY + innerH / 2} x2={width - padX} y2={padY + innerH / 2} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />

          {velocity14d.length > 0 && (
            <>
              <path d={buildArea('stockIn')} fill="url(#velInGrad)" />
              <path d={buildArea('stockOut')} fill="url(#velOutGrad)" />
              <path d={buildPath('stockIn')} fill="none" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
              <path d={buildPath('stockOut')} fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
            </>
          )}

          {velocity14d.map((d, idx) => {
            const x = getX(idx);
            return (
              <g key={d.date}>
                {hoverIdx === idx && (
                  <line x1={x} y1={padY} x2={x} y2={padY + innerH} stroke="rgba(255,255,255,0.22)" strokeDasharray="2 2" />
                )}
                <circle
                  cx={x}
                  cy={getY(d.stockIn)}
                  r={hoverIdx === idx ? 4 : 2.2}
                  fill="#22D3EE"
                />
                <circle
                  cx={x}
                  cy={getY(d.stockOut)}
                  r={hoverIdx === idx ? 4 : 2.2}
                  fill="#F59E0B"
                />
                <rect
                  x={x - innerW / 28}
                  y={0}
                  width={innerW / 14}
                  height={height}
                  fill="transparent"
                  style={{ cursor: 'crosshair' }}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Right 35%: Top Movers (30d) Mini-List */}
      <div
        style={{
          background: 'rgba(7, 11, 16, 0.55)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 12,
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div className="kpi-label">Top Movers (30d Outbound)</div>
        {topMovingProducts.length === 0 ? (
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No outbound movement in last 30 days.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {topMovingProducts.map((m, idx) => (
              <div
                key={m.productId || m.productSku}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.8rem',
                  borderBottom: idx < topMovingProducts.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                  paddingBottom: idx < topMovingProducts.length - 1 ? 6 : 0,
                }}
              >
                <div style={{ minWidth: 0, paddingRight: 8 }}>
                  <div style={{ color: 'var(--text-primary)', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {m.productName}
                  </div>
                  <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--cyan)' }}>
                    {m.productSku}
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="mono" style={{ color: 'var(--amber)', fontWeight: 600 }}>
                    -{m.totalOut30d}
                  </div>
                  <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    {m.avgDailyOut}/d
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

