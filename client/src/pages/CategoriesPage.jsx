import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';

export default function CategoriesPage({ user, addToast }) {
  const isAdmin = user?.role === 'admin';
  const [categories, setCategories] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ name: '', description: '', status: 'active' });
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCategories = async () => {
    try {
      const params = new URLSearchParams({ limit: 50 });
      if (search) params.set('search', search);
      const res = await api.get(`/categories?${params.toString()}`);
      setCategories(res.data.data || []);
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  useEffect(() => {
    loadCategories();
  }, [search]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/categories/${editingId}`, form);
        addToast?.('Category updated.', 'success');
      } else {
        await api.post('/categories', form);
        addToast?.('Category created.', 'success');
      }
      setForm({ name: '', description: '', status: 'active' });
      setEditingId(null);
      setShowModal(false);
      loadCategories();
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/categories/${id}`);
      addToast?.('Category deleted.', 'info');
      loadCategories();
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  return (
    <div>
      <div className="glass-card">
        <div className="card-header">
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <input
              placeholder="Search categories…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          {isAdmin && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setEditingId(null);
                setForm({ name: '', description: '', status: 'active' });
                setShowModal(true);
              }}
            >
              <Plus size={16} /> New Category
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Status</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {categories.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 4 : 3} style={{ color: 'var(--text-muted)' }}>
                    No categories found.
                  </td>
                </tr>
              ) : (
                categories.map((c) => (
                  <tr key={c._id}>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{c.description || '-'}</td>
                    <td>
                      <span className={`pill-badge ${c.status === 'active' ? 'pill-emerald' : 'pill-crimson'}`}>
                        {c.status}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="actions-cell">
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditingId(c._id);
                            setForm({ name: c.name, description: c.description || '', status: c.status });
                            setShowModal(true);
                          }}
                        >
                          Edit
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c._id)}>
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isAdmin && showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">{editingId ? 'Edit Category' : 'Add Category'}</h3>
              <button type="button" className="icon-btn" onClick={() => setShowModal(false)}>
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="form-group">
                <label>Name *</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label>Description</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="active">active</option>
                  <option value="inactive">inactive</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingId ? 'Save Changes' : 'Create Category'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
