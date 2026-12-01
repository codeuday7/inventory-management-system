import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';

const INITIAL_USER = { name: '', email: '', password: '', role: 'staff', isActive: true };

export default function UsersPage({ user: currentUser, addToast }) {
  const [users, setUsers] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [form, setForm] = useState(INITIAL_USER);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadUsers = async () => {
    try {
      const params = new URLSearchParams({ limit: 50 });
      if (search) params.set('search', search);
      if (roleFilter) params.set('role', roleFilter);
      const res = await api.get(`/users?${params.toString()}`);
      setUsers(res.data.data || []);
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  useEffect(() => {
    loadUsers();
  }, [search, roleFilter]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/users/${editingId}`, {
          name: form.name,
          email: form.email,
          role: form.role,
          isActive: form.isActive,
        });
        addToast?.('User updated successfully.', 'success');
      } else {
        await api.post('/users', {
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
        });
        addToast?.('User created successfully.', 'success');
      }
      setShowModal(false);
      setEditingId(null);
      setForm(INITIAL_USER);
      loadUsers();
    } catch (err) {
      addToast?.(getErrorMessage(err), 'error');
    }
  };

  const handleDeactivate = async (id) => {
    try {
      await api.delete(`/users/${id}`);
      addToast?.('User deactivated.', 'info');
      loadUsers();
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
              placeholder="Search name or email…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All Roles</option>
              <option value="admin">Admin</option>
              <option value="staff">Staff</option>
            </select>
          </div>

          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingId(null);
              setForm(INITIAL_USER);
              setShowModal(true);
            }}
          >
            <Plus size={16} /> New User
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ color: 'var(--text-muted)' }}>No users found.</td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u._id === currentUser?._id;
                  return (
                    <tr key={u._id}>
                      <td style={{ fontWeight: 600 }}>
                        {u.name} {isSelf && <span className="pill-badge pill-muted">YOU</span>}
                      </td>
                      <td className="mono">{u.email}</td>
                      <td>
                        <span className={`pill-badge ${u.role === 'admin' ? 'pill-cyan' : 'pill-amber'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <span className={`pill-badge ${u.isActive ? 'pill-emerald' : 'pill-crimson'}`}>
                          {u.isActive ? 'active' : 'inactive'}
                        </span>
                      </td>
                      <td className="actions-cell">
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditingId(u._id);
                            setForm({
                              name: u.name,
                              email: u.email,
                              password: '',
                              role: u.role,
                              isActive: u.isActive,
                            });
                            setShowModal(true);
                          }}
                        >
                          Edit
                        </button>
                        {u.isActive && !isSelf && (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeactivate(u._id)}
                          >
                            Deactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="modal-panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">{editingId ? 'Edit User' : 'Create User'}</h3>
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
                <label>Email *</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              {!editingId && (
                <div className="form-group">
                  <label>Password (min 8, letter + number) *</label>
                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required
                    minLength={8}
                  />
                </div>
              )}
              <div className="form-grid">
                <div className="form-group">
                  <label>Role</label>
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    <option value="staff">staff</option>
                    <option value="admin">admin</option>
                  </select>
                </div>
                {editingId && (
                  <div className="form-group">
                    <label>Active Status</label>
                    <select
                      value={String(form.isActive)}
                      onChange={(e) => setForm({ ...form, isActive: e.target.value === 'true' })}
                    >
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingId ? 'Save Changes' : 'Create User'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

