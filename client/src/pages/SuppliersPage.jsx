import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';

const INITIAL_SUPPLIER = { name: '', contactPerson: '', email: '', phone: '', status: 'active' };

export default function SuppliersPage({ user, addToast }) {
  const isAdmin = user?.role === 'admin';
  const [suppliers, setSuppliers] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(INITIAL_SUPPLIER);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadSuppliers = async () => {
    try {
      const params = new URLSearchParams({ limit: 50 });
      if (search) params.set('search', search);
      const res = await api.get(`/suppliers?${params.toString()}`);
      setSuppliers(res.data.data || []);
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, [search]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: form.name,
        contactPerson: form.contactPerson || undefined,
        email: form.email.trim(),
        phone: form.phone.trim(),
        status: form.status,
      };

      if (editingId) {
        await api.put(`/suppliers/${editingId}`, payload);
        addToast?.('Supplier updated.', 'success');
      } else {
        await api.post('/suppliers', payload);
        addToast?.('Supplier created.', 'success');
      }
      setForm(INITIAL_SUPPLIER);
      setEditingId(null);
      setShowModal(false);
      loadSuppliers();
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/suppliers/${id}`);
      addToast?.('Supplier deleted.', 'info');
      loadSuppliers();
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
              placeholder="Search suppliers…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          {isAdmin && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setEditingId(null);
                setForm(INITIAL_SUPPLIER);
                setShowModal(true);
              }}
            >
              <Plus size={16} /> New Supplier
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Status</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {suppliers.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} style={{ color: 'var(--text-muted)' }}>
                    No suppliers found.
                  </td>
                </tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s._id}>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{s.contactPerson || '-'}</td>
                    <td className="mono">{s.email || '-'}</td>
                    <td className="mono">{s.phone || '-'}</td>
                    <td>
                      <span className={`pill-badge ${s.status === 'active' ? 'pill-emerald' : 'pill-crimson'}`}>
                        {s.status}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="actions-cell">
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditingId(s._id);
                            setForm({
                              name: s.name,
                              contactPerson: s.contactPerson || '',
                              email: s.email || '',
                              phone: s.phone || '',
                              status: s.status,
                            });
                            setShowModal(true);
                          }}
                        >
                          Edit
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(s._id)}>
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
          <div className="modal-panel" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">{editingId ? 'Edit Supplier' : 'Add Supplier'}</h3>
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
                  <label>Contact Person</label>
                  <input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Phone *</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    <option value="active">active</option>
                    <option value="inactive">inactive</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingId ? 'Save Changes' : 'Create Supplier'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
