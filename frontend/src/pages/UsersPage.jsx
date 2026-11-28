import { useState } from 'react';
import { Search, Shield, Trash2, Save } from 'lucide-react';
import { authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function UsersPage({ notify }) {
  const { email, role, isAdmin } = useAuth();
  const [lookupId, setLookupId] = useState('1');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editForm, setEditForm] = useState({
    username: '',
    email: '',
    password: '',
    role: 'EMPLOYEE',
  });

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!lookupId.trim()) return;
    setLoading(true);
    try {
      const data = await authApi.getUserById(lookupId.trim());
      setUser(data);
      setEditForm({
        username: data.username || '',
        email: data.email || '',
        password: data.password || '',
        role: data.role || 'EMPLOYEE',
      });
    } catch (err) {
      setUser(null);
      notify(err.message || 'User not found', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    try {
      const updated = await authApi.updateUser(user.id, editForm);
      setUser(updated);
      notify('User updated successfully');
    } catch (err) {
      notify(err.message || 'Failed to update user', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user?.id) return;
    if (!window.confirm(`Delete user #${user.id} (${user.email})?`)) return;
    try {
      await authApi.deleteUser(user.id);
      setUser(null);
      notify('User deleted successfully');
    } catch (err) {
      notify(err.message || 'Failed to delete user', 'error');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Users &amp; Profile</h1>
          <p className="page-subtitle">
            Inspect your active JWT session and look up or manage user accounts by ID.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={17} color="var(--primary)" />
              <span>Current Session</span>
            </h3>
          </div>
          <div style={{ display: 'grid', gap: 12, fontSize: 14 }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Signed-in Email</div>
              <div style={{ fontWeight: 700, marginTop: 2 }}>{email}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Assigned Role</div>
              <div style={{ marginTop: 4 }}>
                <span className={`badge ${isAdmin ? 'badge-success' : 'badge-primary'}`}>{role}</span>
              </div>
            </div>
            <div className="alert-banner info" style={{ marginTop: 4 }}>
              <span>
                {isAdmin
                  ? 'You have ADMIN permissions: you can manage budgets, categories, reports, expenses, and users.'
                  : 'You have EMPLOYEE permissions: you can view all analytics/reports and add new expenses.'}
              </span>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">User Lookup (by ID)</h3>
              <p className="card-subtitle">Calls `/auth/user/{'{id}'}`</p>
            </div>
          </div>

          <form onSubmit={handleLookup} className="filter-bar" style={{ marginBottom: 18 }}>
            <input
              className="input"
              type="number"
              min="1"
              style={{ flex: 1 }}
              placeholder="Enter User ID (e.g. 1)"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Search size={15} />
              <span>{loading ? 'Searching...' : 'Find User'}</span>
            </button>
          </form>

          {user && (
            <form onSubmit={handleUpdate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Username</label>
                  <input
                    className="input"
                    disabled={!isAdmin}
                    value={editForm.username}
                    onChange={(e) => setEditForm((p) => ({ ...p, username: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Role</label>
                  <select
                    className="select"
                    disabled={!isAdmin}
                    value={editForm.role}
                    onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
                  >
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
                <div className="form-group full">
                  <label className="form-label">Email</label>
                  <input
                    className="input"
                    type="email"
                    disabled={!isAdmin}
                    value={editForm.email}
                    onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>
                {isAdmin && (
                  <div className="form-group full">
                    <label className="form-label">Password</label>
                    <input
                      className="input"
                      type="text"
                      value={editForm.password}
                      onChange={(e) => setEditForm((p) => ({ ...p, password: e.target.value }))}
                    />
                  </div>
                )}
              </div>

              {isAdmin && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                  <button type="button" className="btn btn-danger" onClick={handleDelete}>
                    <Trash2 size={15} />
                    <span>Delete User</span>
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    <Save size={15} />
                    <span>{saving ? 'Updating...' : 'Save Changes'}</span>
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </>
  );
}
