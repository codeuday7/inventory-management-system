import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import api, { downloadFile, getErrorMessage } from '../api/client';

export default function TransactionsPage({ user, addToast }) {
  const isAdmin = user?.role === 'admin';
  const [transactions, setTransactions] = useState([]);
  const [products, setProducts] = useState([]);
  const [exporting, setExporting] = useState('');
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalItems: 0 });
  const [filters, setFilters] = useState({
    type: '',
    productId: '',
    startDate: '',
    endDate: '',
    page: 1,
  });

  useEffect(() => {
    api
      .get('/products?limit=100&status=all')
      .then((res) => setProducts(res.data.data || []))
      .catch(() => {});
  }, []);

  // 300ms debounce on filter/date changes
  useEffect(() => {
    const timer = setTimeout(() => {
      const loadTx = async () => {
        try {
          const params = new URLSearchParams();
          params.set('page', filters.page);
          params.set('limit', 10);
          if (filters.type) params.set('type', filters.type);
          if (filters.productId) params.set('productId', filters.productId);
          if (filters.startDate) params.set('startDate', filters.startDate);
          if (filters.endDate) params.set('endDate', filters.endDate);

          const res = await api.get(`/transactions?${params.toString()}`);
          setTransactions(res.data.data || []);
          setPagination(res.data.pagination || { page: 1, totalPages: 1, totalItems: 0 });
        } catch (err) {
          addToast?.(getErrorMessage(err), 'error');
        }
      };
      loadTx();
    }, 300);
    return () => clearTimeout(timer);
  }, [filters, addToast]);

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const params = new URLSearchParams({ format });
      if (filters.type) params.set('type', filters.type);
      if (filters.productId) params.set('productId', filters.productId);
      if (filters.startDate) params.set('startDate', filters.startDate);
      if (filters.endDate) params.set('endDate', filters.endDate);

      const filename = await downloadFile(
        `/transactions/export?${params.toString()}`,
        `transactions-audit.${format}`
      );
      addToast?.(`Exported ${filename}`, 'success');
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    } finally {
      setExporting('');
    }
  };

  return (
    <div className="glass-card">
      <div className="card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h2 className="card-title">
            Transaction Audit Log {isAdmin ? '(All Users)' : '(Your Transactions Only)'}
          </h2>
          <span className="pill-badge pill-muted">APPEND-ONLY</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!!exporting}
            onClick={() => handleExport('csv')}
          >
            <Download size={14} /> {exporting === 'csv' ? 'Exporting…' : 'Export CSV'}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!!exporting}
            onClick={() => handleExport('pdf')}
          >
            <FileText size={14} /> {exporting === 'pdf' ? 'Generating…' : 'Export PDF'}
          </button>
        </div>
      </div>

      <div className="toolbar">
        <select
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value, page: 1 })}
        >
          <option value="">All Types</option>
          <option value="STOCK_IN">STOCK_IN</option>
          <option value="STOCK_OUT">STOCK_OUT</option>
          <option value="ADJUSTMENT">ADJUSTMENT</option>
        </select>

        <select
          value={filters.productId}
          onChange={(e) => setFilters({ ...filters, productId: e.target.value, page: 1 })}
        >
          <option value="">All Products</option>
          {products.map((p) => (
            <option key={p._id} value={p._id}>
              {p.sku} — {p.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters({ ...filters, startDate: e.target.value, page: 1 })}
          title="Start Date"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters({ ...filters, endDate: e.target.value, page: 1 })}
          title="End Date"
        />
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() =>
            setFilters({ type: '', productId: '', startDate: '', endDate: '', page: 1 })
          }
        >
          Reset
        </button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Type</th>
              <th>Product</th>
              <th>Qty</th>
              <th>Prev → New</th>
              <th>Price / Total</th>
              <th>Reason / Ref</th>
              <th>Performed By</th>
            </tr>
          </thead>
          <tbody>
            {transactions.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ color: 'var(--text-muted)' }}>
                  No transactions found.
                </td>
              </tr>
            ) : (
              transactions.map((tx) => {
                const badgeClass =
                  tx.type === 'STOCK_IN'
                    ? 'pill-cyan'
                    : tx.type === 'STOCK_OUT'
                    ? 'pill-crimson'
                    : 'pill-amber';
                const priceDisplay =
                  tx.type === 'STOCK_OUT' && tx.unitSellingPrice !== undefined
                    ? `@ ${tx.unitSellingPrice.toFixed(2)} · ${(tx.totalValue ?? tx.quantity * tx.unitSellingPrice).toFixed(2)}`
                    : tx.type === 'STOCK_IN' && isAdmin && tx.unitCost !== undefined
                    ? `@ ${tx.unitCost.toFixed(2)} · ${(tx.totalValue ?? tx.quantity * tx.unitCost).toFixed(2)}`
                    : '-';
                return (
                  <tr key={tx._id}>
                    <td className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {new Date(tx.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <span className={`pill-badge ${badgeClass}`}>{tx.type.replace('_', ' ')}</span>
                    </td>
                    <td>
                      <span className="mono" style={{ color: 'var(--cyan)' }}>{tx.productSku}</span>{' '}
                      — {tx.productName}
                    </td>
                    <td className="mono">{tx.quantity}</td>
                    <td className="mono">
                      {tx.previousStock} → {tx.newStock}
                    </td>
                    <td className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-primary)' }}>
                      {priceDisplay}
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {tx.reason || '-'}
                      {tx.reference ? ` (Ref: ${tx.reference})` : ''}
                    </td>
                    <td>{tx.performedBy?.name || '-'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="pagination">
        <span className="mono">
          Page {pagination.page} / {pagination.totalPages} ({pagination.totalItems} records)
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn btn-ghost btn-sm"
            disabled={pagination.page <= 1}
            onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
          >
            Previous
          </button>
          <button
            className="btn btn-ghost btn-sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
