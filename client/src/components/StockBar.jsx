/**
 * Segmented 10-LED Stock Bar
 * - 10 vertical rounded pill segments (4px x 14px, 2px gap)
 * - Filled proportionally to currentStock / maxReference (using minStockThreshold * 2)
 * - Color-coded: Emerald (healthy), Amber (low), Crimson (out of stock)
 */
export default function StockBar({ currentStock = 0, minStockThreshold = 5, unit = 'pcs' }) {
  const totalSegments = 10;
  const threshold = Math.max(minStockThreshold, 1);
  const fullScale = threshold * 2;

  let filled = 0;
  let colorClass = 'emerald';

  if (currentStock === 0) {
    filled = 0;
    colorClass = 'crimson';
  } else if (currentStock <= minStockThreshold) {
    filled = Math.max(1, Math.min(totalSegments, Math.round((currentStock / fullScale) * totalSegments)));
    colorClass = 'amber';
  } else {
    filled = Math.max(6, Math.min(totalSegments, Math.round((currentStock / fullScale) * totalSegments)));
    colorClass = 'emerald';
  }

  return (
    <div className="led-stock-wrap">
      <div className="led-segments" title={`${currentStock} ${unit} (min ${minStockThreshold})`}>
        {Array.from({ length: totalSegments }, (_, idx) => (
          <span
            key={idx}
            className={`led-seg ${idx < filled ? colorClass : ''}`}
          />
        ))}
      </div>
      <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
        {currentStock} <span style={{ color: 'var(--text-muted)' }}>{unit}</span>
      </span>
    </div>
  );
}

