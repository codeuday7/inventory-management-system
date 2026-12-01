import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import api, { getErrorMessage, invalidateDashboardCache } from '../api/client';
import StockBar from '../components/StockBar';

const INITIAL_FORM = {
  name: '',
  sku: '',
  description: '',
  category: '',
  supplier: '',
  purchasePrice: '',
  sellingPrice: '',
  minStockThreshold: 5,
  unit: 'pcs',
};

export default function ProductsPage({ user, addToast, externalSearch = '' }) {
  const isAdmin = user?.role === 'admin';
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalItems: 0 });
  const [searchInput, setSearchInput] = useState(externalSearch);
  const [filters, setFilters] = useState({
    search: externalSearch,
    category: '',
    stockStatus: '',
    status: 'active',
    page: 1,
  });
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState('');

  // Sync top command-bar search into local searchInput
  useEffect(() => {
    setSearchInput(externalSearch);
  }, [externalSearch]);

  // 300ms debounce for search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadProducts = async () => {
    setError('');
    try {
      const params = new URLSearchParams();
      params.set('page', filters.page);
      params.set('limit', 10);
      if (filters.search) params.set('search', filters.search);
      if (filters.category) params.set('category', filters.category);
      if (filters.stockStatus) params.set('stockStatus', filters.stockStatus);
      if (isAdmin && filters.status) params.set('status', filters.status);

      const res = await api.get(`/products?${params.toString()}`);
      setProducts(res.data.data || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, totalItems: 0 });
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      addToast?.(msg, 'error');
    }
  };

  useEffect(() => {
    const loadRefs = async () => {
      try {
        const [catRes, supRes] = await Promise.all([
          api.get('/categories?limit=100&status=active'),
          api.get('/suppliers?limit=100&status=active'),
        ]);
        setCategories(catRes.data.data || []);
        setSuppliers(supRes.data.data || []);
      } catch (err) {
        addToast?.(getErrorMessage(err), 'error');
      }
    };
    loadRefs();
  }, [addToast]);

  useEffect(() => {
    loadProducts();
  }, [filters]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        name: form.name,
        sku: form.sku,
        description: form.description || undefined,
        category: form.category,
        supplier: form.supplier || null,
        purchasePrice: Number(form.purchasePrice),
        sellingPrice: Number(form.sellingPrice),
        minStockThreshold: Number(form.minStockThreshold),
        unit: form.unit,
      };
      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
        addToast?.('Product updated successfully.', 'success');
      } else {
        await api.post('/products', payload);
        addToast?.('Product created at 0 stock. Use Stock Management to add units.', 'success');
      }
      setForm(INITIAL_FORM);
      setEditingId(null);
      setShowModal(false);
      invalidateDashboardCache();
      loadProducts();
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      addToast?.(msg, 'error');
    }
  };

  const handleEdit = (p) => {
    setForm({
      name: p.name,
      sku: p.sku,
      description: p.description || '',
      category: p.category?._id || '',
      supplier: p.supplier?._id || '',
      purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice,
      minStockThreshold: p.minStockThreshold,
      unit: p.unit,
    });
    setEditingId(p._id);
    setShowModal(true);
    setError('');
  };

  const handleArchive = async (id) => {
    try {
      await api.delete(`/products/${id}`);
      invalidateDashboardCache();
      addToast?.('Product archived.', 'info');
      loadProducts();
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  const handleRestore = async (id) => {
    try {
      await api.patch(`/products/${id}/restore`);
      invalidateDashboardCache();
      addToast?.('Product restored to active.', 'success');
      loadProducts();
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  return (
    <div>
      {error && <div className="alert-inline-error">{error}</div>}

      <div className="glass-card">
        <div className="card-header">
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <input
              placeholder="Search name or SKU…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value, page: 1 })}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            <select
              value={filters.stockStatus}
              onChange={(e) => setFilters({ ...filters, stockStatus: e.target.value, page: 1 })}
            >
              <option value="">All Stock Levels</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
            {isAdmin && (
              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
              >
                <option value="active">Active</option>
                <option value="archived">Archived</option>
                <option value="all">All Statuses</option>
              </select>
            )}
          </div>

          {isAdmin && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setEditingId(null);
                setForm(INITIAL_FORM);
                setShowModal(true);
                setError('');
              }}
            >
              <Plus size={16} /> New Product
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Name</th>
                <th>Category</th>
                <th>Buy / Sell</th>
                <th>Current Stock</th>
                <th>Status</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} style={{ color: 'var(--text-muted)' }}>
                    No products match your filters.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p._id}>
                    <td className="mono" style={{ color: 'var(--cyan)' }}>{p.sku}</td>
                    <td>{p.name}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{p.category?.name || '-'}</td>
                    <td className="mono">
                      {p.purchasePrice.toFixed(2)} / {p.sellingPrice.toFixed(2)}
                    </td>
                    <td>
                      <StockBar
                        currentStock={p.currentStock}
                        minStockThreshold={p.minStockThreshold}
                        unit={p.unit}
                      />
                    </td>
                    <td>
                      <span className={`pill-badge ${p.status === 'active' ? 'pill-emerald' : 'pill-crimson'}`}>
                        {p.status}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="actions-cell">
                        <button className="btn btn-ghost btn-sm" onClick={() => handleEdit(p)}>
                          Edit
                        </button>
                        {p.status === 'active' ? (
                          <button className="btn btn-danger btn-sm" onClick={() => handleArchive(p._id)}>
                            Archive
                          </button>
                        ) : (
                          <button className="btn btn-emerald btn-sm" onClick={() => handleRestore(p._id)}>
                            Restore
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span className="mono">
            Page {pagination.page} / {pagination.totalPages} ({pagination.totalItems} items)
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

      {/* Frosted Glass Create / Edit Modal */}
      {isAdmin && showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">{editingId ? 'Edit Product' : 'Create Product'}</h3>
              <button type="button" className="icon-btn" onClick={() => setShowModal(false)}>
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Name *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>SKU *</label>
                  <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Category *</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required>
                    <option value="">Select category…</option>
                    {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Supplier (optional)</label>
                  <select value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })}>
                    <option value="">None</option>
                    {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Purchase Price *</label>
                  <input type="number" step="0.01" min="0" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Selling Price *</label>
                  <input type="number" step="0.01" min="0" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Min Stock Threshold</label>
                  <input type="number" min="0" value={form.minStockThreshold} onChange={(e) => setForm({ ...form, minStockThreshold: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Unit</label>
                  <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                    {['pcs', 'kg', 'g', 'litre', 'ml', 'box', 'pack', 'dozen', 'meter'].map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Description</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingId ? 'Save Changes' : 'Create Product'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
