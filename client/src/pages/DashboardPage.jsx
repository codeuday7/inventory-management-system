import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import api, {
  downloadFile,
  getDashboardCache,
  getErrorMessage,
  setDashboardCache,
} from '../api/client';
import StockBar from '../components/StockBar';
import CategoryVisualizer from '../components/CategoryVisualizer';
import VelocityChart from '../components/VelocityChart';
import {
  CyanAreaSparkline,
  CyanDualWaveSparkline,
  AmberWaveSparkline,
  CrimsonStepSparkline,
} from '../components/Sparklines';

const formatRelativeTime = (iso) => {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString();
};

export default function DashboardPage({ user, addToast }) {
  const userId = user?._id || user?.id;
  const cached = getDashboardCache(userId);

  const [summary, setSummary] = useState(cached?.summary || null);
  const [lowStock, setLowStock] = useState(cached?.lowStock || []);
  const [analytics, setAnalytics] = useState(
    cached?.analytics || { productRunways: [], velocity14d: [], topMovingProducts: [] }
  );
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!cached?.summary);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    let active = true;
    const existingCache = getDashboardCache(userId);
    if (!existingCache?.summary) {
      setLoading(true);
    }
    setError('');

    // Fire all 3 requests in parallel; render each slice as soon as it resolves
    const summaryReq = api.get('/dashboard/summary').then((res) => {
      if (!active) return;
      const data = res.data.data;
      setSummary(data);
      setLoading(false);
      setDashboardCache(userId, { summary: data });
    });

    const lowStockReq = api.get('/dashboard/low-stock?limit=10').then((res) => {
      if (!active) return;
      const data = res.data.data || [];
      setLowStock(data);
      setDashboardCache(userId, { lowStock: data });
    });

    const analyticsReq = api.get('/dashboard/analytics').then((res) => {
      if (!active) return;
      const data = res.data.data || { productRunways: [], velocity14d: [], topMovingProducts: [] };
      setAnalytics(data);
      setDashboardCache(userId, { analytics: data });
    });

    Promise.allSettled([summaryReq, lowStockReq, analyticsReq]).then((results) => {
      if (!active) return;
      const summaryResult = results[0];
      if (summaryResult.status === 'rejected' && !getDashboardCache(userId)?.summary) {
        setError(getErrorMessage(summaryResult.reason));
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [userId]);

  const handleLowStockExport = async (format) => {
    setExporting(format);
    try {
      const filename = await downloadFile(
        `/dashboard/low-stock/export?format=${format}`,
        `low-stock-report.${format}`
      );
      addToast?.(`Exported ${filename}`, 'success');
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    } finally {
      setExporting('');
    }
  };

  const runwayMap = new Map(
    (analytics.productRunways || []).map((r) => [String(r.productId), r])
  );

  if (!summary && loading) {
    return (
      <div>
        <div className="kpi-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="glass-card kpi-card">
              <div className="skeleton-line" style={{ width: '55%' }} />
              <div className="skeleton-line" style={{ width: '35%', height: 26, margin: '8px 0' }} />
              <div className="skeleton-block" style={{ height: 34, width: '100%' }} />
            </div>
          ))}
        </div>
        <div className="bento-split">
          <div className="bento-left">
            <div className="glass-card">
              <div className="skeleton-line" style={{ width: '30%', marginBottom: 14 }} />
              <div className="skeleton-block" style={{ height: 210, width: '100%' }} />
            </div>
            <div className="glass-card">
              <div className="skeleton-line" style={{ width: '35%', marginBottom: 14 }} />
              <div className="skeleton-block" style={{ height: 150, width: '100%' }} />
            </div>
          </div>
          <div className="bento-right">
            <div className="glass-card">
              <div className="skeleton-line" style={{ width: '50%', marginBottom: 14 }} />
              <div className="skeleton-block" style={{ height: 360, width: '100%' }} />
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (error && !summary) return <div className="alert-inline-error">{error}</div>;
  if (!summary) return null;

  return (
    <div>
      {/* Row 1: 4-Column KPI Telemetry Strip */}
      <div className="kpi-grid">
        <div className="glass-card glow-cyan kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Active Products</span>
            <span className="pill-badge pill-emerald">+{summary.totalCategories} CAT</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{summary.totalProducts}</span>
          </div>
          <CyanAreaSparkline />
        </div>

        <div className="glass-card glow-cyan kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Stock Units</span>
            <span className="pill-badge pill-cyan">{summary.totalSuppliers} SUP</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{summary.totalStockUnits}</span>
          </div>
          <CyanDualWaveSparkline />
        </div>

        <div className="glass-card glow-violet kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Total Units Sold</span>
            <span className="pill-badge pill-violet">OUTBOUND</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: 'var(--violet)' }}>
              {summary.totalUnitsSold ?? 0}
            </span>
          </div>
          <CyanAreaSparkline />
        </div>

        <div className="glass-card glow-amber kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Low Stock Alerts</span>
            <span className="pill-badge pill-amber">REQUIRES ACTION</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: 'var(--amber)' }}>
              {summary.lowStockCount}
            </span>
          </div>
          <AmberWaveSparkline />
        </div>

        <div className="glass-card glow-crimson kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Out of Stock</span>
            <span className="pill-badge pill-crimson">CRITICAL</span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value" style={{ color: 'var(--crimson)' }}>
              {summary.outOfStockCount}
            </span>
          </div>
          <CrimsonStepSparkline />
        </div>
      </div>

      {/* Admin-Only Financial Telemetry Row: Current Stock Value vs Realized Sales */}
      {isAdmin && (
        <div className="kpi-grid-4">
          <div className="glass-card glow-violet" style={{ padding: '12px 14px' }}>
            <div className="kpi-top">
              <span className="kpi-label">Purchase Value</span>
              <span className="pill-badge pill-violet">STOCK COST</span>
            </div>
            <div className="kpi-value" style={{ marginTop: 6, fontSize: '1.45rem' }}>
              {(summary.inventoryPurchaseValue ?? 0).toFixed(2)}
            </div>
          </div>

          <div className="glass-card glow-cyan" style={{ padding: '12px 14px' }}>
            <div className="kpi-top">
              <span className="kpi-label">Selling Value</span>
              <span className="pill-badge pill-cyan">STOCK RETAIL</span>
            </div>
            <div className="kpi-value" style={{ marginTop: 6, fontSize: '1.45rem', color: 'var(--cyan)' }}>
              {(summary.inventorySellingValue ?? 0).toFixed(2)}
            </div>
          </div>

          <div className="glass-card glow-amber" style={{ padding: '12px 14px' }}>
            <div className="kpi-top">
              <span className="kpi-label">Total Sales Revenue</span>
              <span className="pill-badge pill-amber">REALIZED SALES</span>
            </div>
            <div className="kpi-value" style={{ marginTop: 6, fontSize: '1.45rem', color: 'var(--amber)' }}>
              {(summary.totalSalesRevenue ?? 0).toFixed(2)}
            </div>
          </div>

          <div className="glass-card" style={{ padding: '12px 14px', borderColor: 'var(--emerald-border)' }}>
            <div className="kpi-top">
              <span className="kpi-label">Realized Profit</span>
              <span className="pill-badge pill-emerald">REALIZED MARGIN</span>
            </div>
            <div
              className="kpi-value"
              style={{
                marginTop: 6,
                fontSize: '1.45rem',
                color: (summary.totalRealizedProfit ?? 0) >= 0 ? 'var(--emerald)' : 'var(--crimson)',
              }}
            >
              {(summary.totalRealizedProfit ?? 0).toFixed(2)}
            </div>
          </div>
        </div>
      )}

      {/* Row 2 & 3: Asymmetric Split (Left ~70% stacked, Right ~30% full-height) */}
      <div className="bento-split">
        <div className="bento-left">
          {/* Top-Left Centerpiece: Stock by Category */}
          <div className="glass-card">
            <div className="card-header">
              <h2 className="card-title">Stock by Category</h2>
              <span className="pill-badge pill-cyan">
                {summary.stockSummaryByCategory?.length || 0} ACTIVE
              </span>
            </div>
            <CategoryVisualizer
              categories={summary.stockSummaryByCategory || []}
              isAdmin={isAdmin}
            />
          </div>

          {/* Bottom-Left: Low & Out-of-Stock Products */}
          <div className="glass-card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <h2 className="card-title">Low & Out-of-Stock Products</h2>
                <span className="pill-badge pill-amber">{lowStock.length} FLAGGED</span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={!!exporting}
                  onClick={() => handleLowStockExport('csv')}
                >
                  <Download size={14} /> {exporting === 'csv' ? 'Exporting…' : 'Export CSV'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!!exporting}
                  onClick={() => handleLowStockExport('pdf')}
                >
                  <FileText size={14} /> {exporting === 'pdf' ? 'Generating…' : 'Export PDF'}
                </button>
              </div>
            </div>
            {lowStock.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                All active products are sufficiently stocked.
              </p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Name</th>
                      <th>Category</th>
                      <th>Current Stock</th>
                      <th>Min Threshold</th>
                      <th>Runway</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStock.map((p) => {
                      const isOut = p.currentStock === 0;
                      const runway = runwayMap.get(String(p._id));
                      const days = runway?.daysOfStockLeft;
                      const risk = runway?.stockoutRisk || (isOut ? 'critical' : 'healthy');
                      const runwayBadgeClass =
                        risk === 'critical'
                          ? 'pill-crimson'
                          : risk === 'warning'
                          ? 'pill-amber'
                          : 'pill-muted';
                      const runwayLabel =
                        days !== null && days !== undefined ? `~${days}d left` : 'Stable';

                      return (
                        <tr key={p._id}>
                          <td className="mono" style={{ color: 'var(--cyan)' }}>{p.sku}</td>
                          <td>{p.name}</td>
                          <td style={{ color: 'var(--text-secondary)' }}>{p.category?.name || '-'}</td>
                          <td>
                            <StockBar
                              currentStock={p.currentStock}
                              minStockThreshold={p.minStockThreshold}
                              unit={p.unit}
                            />
                          </td>
                          <td className="mono">{p.minStockThreshold}</td>
                          <td>
                            <span className={`pill-badge ${runwayBadgeClass}`}>
                              {runwayLabel}
                            </span>
                          </td>
                          <td>
                            <span className={`pill-badge ${isOut ? 'pill-crimson' : 'pill-amber'}`}>
                              {isOut ? 'OUT OF STOCK' : 'LOW STOCK'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 14-Day Stock Velocity Telemetry Card */}
          <div className="glass-card">
            <div className="card-header">
              <h2 className="card-title">14-Day Stock Velocity</h2>
              <span className="pill-badge pill-cyan">INBOUND VS OUTBOUND</span>
            </div>
            <VelocityChart
              velocity14d={analytics.velocity14d || []}
              topMovingProducts={analytics.topMovingProducts || []}
            />
          </div>
        </div>

        {/* Right Full-Height Card: Recent Transactions Feed */}
        <div className="bento-right">
          <div className="glass-card">
            <div className="card-header">
              <h2 className="card-title">
                Recent Transactions {isAdmin ? '(All)' : '(Yours)'}
              </h2>
              <span className="pill-badge pill-muted">LIVE</span>
            </div>

            {summary.recentTransactions?.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                No transactions recorded yet.
              </p>
            ) : (
              <div className="timeline">
                {summary.recentTransactions.map((tx) => {
                  const dotColor =
                    tx.type === 'STOCK_IN'
                      ? 'cyan'
                      : tx.type === 'ADJUSTMENT'
                      ? 'amber'
                      : 'crimson';
                  const badgeClass =
                    tx.type === 'STOCK_IN'
                      ? 'pill-cyan'
                      : tx.type === 'ADJUSTMENT'
                      ? 'pill-amber'
                      : 'pill-crimson';
                  const typeLabel = tx.type.replace('_', ' ');

                  return (
                    <div key={tx._id} className="timeline-item">
                      <span className={`timeline-dot ${dotColor}`} />
                      <div className="timeline-top">
                        <span className={`pill-badge ${badgeClass}`}>{typeLabel}</span>
                        <span className="timeline-time">{formatRelativeTime(tx.createdAt)}</span>
                      </div>
                      <div className="timeline-title">
                        <span className="mono" style={{ color: 'var(--text-primary)' }}>
                          {tx.quantity}x
                        </span>{' '}
                        {tx.productName}
                      </div>
                      <div className="timeline-sub">
                        {tx.previousStock} → {tx.newStock} · {tx.performedBy?.name || 'System'}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
