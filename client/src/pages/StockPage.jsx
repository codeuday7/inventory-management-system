import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import api, { getErrorMessage, invalidateDashboardCache } from '../api/client';
import StockBar from '../components/StockBar';

export default function StockPage({ user, addToast, initialOperation = 'in' }) {
  const isAdmin = user?.role === 'admin';
  const [operation, setOperation] = useState(initialOperation); // 'in' | 'out' | 'adjust'

  useEffect(() => {
    if (initialOperation) setOperation(initialOperation);
  }, [initialOperation]);
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [newQuantity, setNewQuantity] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [unitSellingPrice, setUnitSellingPrice] = useState('');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');

  const loadData = async () => {
    try {
      const [prodRes, supRes] = await Promise.all([
        api.get('/products?limit=100&status=active'),
        api.get('/suppliers?limit=100&status=active'),
      ]);
      setProducts(prodRes.data.data || []);
      setSuppliers(supRes.data.data || []);
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedProduct = products.find((p) => p._id === productId);

  // Pre-fill Selling Price (per unit) when product changes on Stock Out
  useEffect(() => {
    if (selectedProduct) {
      setUnitSellingPrice(String(selectedProduct.sellingPrice ?? ''));
    } else {
      setUnitSellingPrice('');
    }
  }, [productId, products]);

  // Live telemetry preview calculation
  let resultingStock = null;
  if (selectedProduct) {
    if (operation === 'in' && quantity !== '') {
      resultingStock = selectedProduct.currentStock + Math.max(0, Number(quantity));
    } else if (operation === 'out' && quantity !== '') {
      resultingStock = selectedProduct.currentStock - Math.max(0, Number(quantity));
    } else if (operation === 'adjust' && newQuantity !== '') {
      resultingStock = Math.max(0, Number(newQuantity));
    }
  }

  const totalSaleValue =
    operation === 'out' && selectedProduct
      ? Math.round((Number(quantity) || 0) * (Number(unitSellingPrice) || 0) * 100) / 100
      : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      let res;
      if (operation === 'in') {
        const payload = { productId, quantity: Number(quantity) };
        if (supplierId) payload.supplierId = supplierId;
        if (unitCost !== '') payload.unitCost = Number(unitCost);
        if (reference) payload.reference = reference;
        if (reason) payload.reason = reason;
        res = await api.post('/stock/in', payload);
      } else if (operation === 'out') {
        const outPayload = {
          productId,
          quantity: Number(quantity),
          reason,
          reference: reference || undefined,
        };
        if (unitSellingPrice !== '') {
          outPayload.unitSellingPrice = Number(unitSellingPrice);
        }
        res = await api.post('/stock/out', outPayload);
      } else {
        res = await api.post('/stock/adjust', {
          productId,
          newQuantity: Number(newQuantity),
          reason,
        });
      }

      const updated = res.data.data.product;
      invalidateDashboardCache();
      addToast?.(
        `${res.data.message} — ${updated.sku} is now ${updated.currentStock}.`,
        'success'
      );
      setQuantity('');
      setNewQuantity('');
      setUnitCost('');
      setReference('');
      setReason('');
      loadData();
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  const cardGlow =
    operation === 'in' ? 'glow-cyan' : operation === 'out' ? 'glow-crimson' : 'glow-amber';

  return (
    <div>
      {/* Segmented Glowing Operation Tabs */}
      <div className="segmented-tabs">
        <button
          type="button"
          className={`seg-tab ${operation === 'in' ? 'active-cyan' : ''}`}
          onClick={() => setOperation('in')}
        >
          Stock In
        </button>
        <button
          type="button"
          className={`seg-tab ${operation === 'out' ? 'active-crimson' : ''}`}
          onClick={() => setOperation('out')}
        >
          Stock Out
        </button>
        {isAdmin && (
          <button
            type="button"
            className={`seg-tab ${operation === 'adjust' ? 'active-amber' : ''}`}
            onClick={() => setOperation('adjust')}
          >
            Adjustment (Admin)
          </button>
        )}
      </div>

      <div className="bento-split" style={{ gridTemplateColumns: 'minmax(0, 6fr) minmax(260px, 4fr)' }}>
        {/* Left: Operation Form */}
        <div className={`glass-card ${cardGlow}`}>
          <div className="card-header">
            <h2 className="card-title">
              {operation === 'in' && 'Stock In — Add Inventory'}
              {operation === 'out' && 'Stock Out — Dispatch / Remove'}
              {operation === 'adjust' && 'Stock Adjustment — Physical Count'}
            </h2>
            <span
              className={`pill-badge ${
                operation === 'in' ? 'pill-cyan' : operation === 'out' ? 'pill-crimson' : 'pill-amber'
              }`}
            >
              {operation === 'in' ? 'STOCK IN' : operation === 'out' ? 'STOCK OUT' : 'ADJUSTMENT'}
            </span>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Product *</label>
              <select value={productId} onChange={(e) => setProductId(e.target.value)} required>
                <option value="">Select active product…</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.sku} — {p.name} (Stock: {p.currentStock} {p.unit})
                  </option>
                ))}
              </select>
            </div>

            {operation !== 'adjust' ? (
              <div className="form-group">
                <label>Quantity (integer ≥ 1) *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />
              </div>
            ) : (
              <div className="form-group">
                <label>New Counted Quantity (integer ≥ 0) *</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={newQuantity}
                  onChange={(e) => setNewQuantity(e.target.value)}
                  required
                />
              </div>
            )}

            {operation === 'in' && (
              <div className="form-grid">
                <div className="form-group">
                  <label>Supplier (optional)</label>
                  <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                    <option value="">None</option>
                    {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Unit Cost (optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={selectedProduct ? `Default: ${selectedProduct.purchasePrice}` : ''}
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                  />
                </div>
              </div>
            )}

            {operation === 'out' && (
              <div className="form-group">
                <label>Selling Price (per unit, ≥ 0)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder={selectedProduct ? `Catalog: ${selectedProduct.sellingPrice}` : '0.00'}
                  value={unitSellingPrice}
                  onChange={(e) => setUnitSellingPrice(e.target.value)}
                />
              </div>
            )}

            {operation !== 'adjust' && (
              <div className="form-group">
                <label>Reference (PO / Invoice / Sale #, optional)</label>
                <input value={reference} onChange={(e) => setReference(e.target.value)} />
              </div>
            )}

            <div className="form-group">
              <label>Reason {operation === 'in' ? '(optional)' : '*'}</label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required={operation !== 'in'}
              />
            </div>

            <button
              type="submit"
              className={`btn ${
                operation === 'in' ? 'btn-primary' : operation === 'out' ? 'btn-danger' : 'btn-amber'
              }`}
              style={{ width: '100%' }}
            >
              Commit {operation === 'in' ? 'Stock In' : operation === 'out' ? 'Stock Out' : 'Adjustment'}
            </button>
          </form>
        </div>

        {/* Right: Live Telemetry Preview Card */}
        <div className="glass-card" style={{ alignSelf: 'start' }}>
          <div className="card-header">
            <h3 className="card-title">Live Telemetry Preview</h3>
            <span className="pill-badge pill-muted">ATOMIC TX</span>
          </div>

          {!selectedProduct ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              Select a product to preview the resulting stock level before committing.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <div className="kpi-label">Selected SKU</div>
                <div className="mono" style={{ color: 'var(--cyan)', fontSize: '1rem', marginTop: 4 }}>
                  {selectedProduct.sku} — {selectedProduct.name}
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px',
                  background: 'rgba(7, 11, 16, 0.65)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 12,
                }}
              >
                <div>
                  <div className="kpi-label">Current</div>
                  <div className="kpi-value" style={{ fontSize: '1.5rem' }}>
                    {selectedProduct.currentStock}
                  </div>
                </div>
                <ArrowRight size={20} color="#64748B" />
                <div>
                  <div className="kpi-label">Resulting</div>
                  <div
                    className="kpi-value"
                    style={{
                      fontSize: '1.5rem',
                      color:
                        resultingStock !== null && resultingStock < 0
                          ? 'var(--crimson)'
                          : 'var(--cyan)',
                    }}
                  >
                    {resultingStock !== null ? resultingStock : selectedProduct.currentStock}
                  </div>
                </div>
              </div>

              {resultingStock !== null && resultingStock < 0 && (
                <div className="alert-inline-error" style={{ marginBottom: 0 }}>
                  Insufficient stock: atomic guard will reject this Stock Out (409).
                </div>
              )}

              {totalSaleValue !== null && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 14px',
                    background: 'var(--crimson-dim)',
                    border: '1px solid var(--crimson-border)',
                    borderRadius: 10,
                  }}
                >
                  <span className="kpi-label" style={{ color: 'var(--text-primary)' }}>
                    Total Sale Value
                  </span>
                  <span className="mono" style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--cyan)' }}>
                    {totalSaleValue.toFixed(2)}
                  </span>
                </div>
              )}

              <div>
                <div className="kpi-label" style={{ marginBottom: 6 }}>
                  Projected Stock Bar
                </div>
                <StockBar
                  currentStock={Math.max(0, resultingStock !== null ? resultingStock : selectedProduct.currentStock)}
                  minStockThreshold={selectedProduct.minStockThreshold}
                  unit={selectedProduct.unit}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
