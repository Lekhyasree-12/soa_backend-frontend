import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, FolderKanban } from 'lucide-react';
import { categoryApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';

export default function CategoriesPage({ notify }) {
  const { isAdmin } = useAuth();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ categoryName: '', description: '' });

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const list = await categoryApi.getAll();
      setCategories(Array.isArray(list) ? list : []);
    } catch (err) {
      notify(err.message || 'Failed to load categories', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const filtered = useMemo(() => {
    if (!search.trim()) return categories;
    const q = search.toLowerCase();
    return categories.filter(
      (c) =>
        String(c.categoryName || '').toLowerCase().includes(q) ||
        String(c.description || '').toLowerCase().includes(q)
    );
  }, [categories, search]);

  const openAdd = () => {
    setEditing(null);
    setForm({ categoryName: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({ categoryName: cat.categoryName || '', description: cat.description || '' });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        categoryName: form.categoryName.trim(),
        description: form.description.trim(),
      };
      if (editing) {
        await categoryApi.update(editing.id, payload);
        notify('Category updated');
      } else {
        await categoryApi.add(payload);
        notify('Category created');
      }
      window.dispatchEvent(new CustomEvent('categories-updated'));
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      notify(err.message || 'Could not save category', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this category?')) return;
    try {
      await categoryApi.remove(id);
      notify('Category deleted');
      window.dispatchEvent(new CustomEvent('categories-updated'));
      await loadCategories();
    } catch (err) {
      notify(err.message || 'Failed to delete category', 'error');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Categories</h1>
          <p className="page-subtitle">
            Standardized expense categories used across budgets, transactions, and reports.
          </p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} />
            <span>Add Category</span>
          </button>
        )}
      </div>

      <div className="card">
        <div className="filter-bar" style={{ marginBottom: 18 }}>
          <div className="search-box">
            <Search size={16} />
            <input
              className="input"
              placeholder="Search categories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="badge badge-primary">{filtered.length} categories</span>
        </div>

        {loading ? (
          <div className="empty-state">
            <span className="spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">No categories found.</div>
        ) : (
          <div className="grid-3">
            {filtered.map((cat) => (
              <div
                key={cat.id}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 14,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 12,
                  background: 'var(--bg-subtle)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="kpi-icon" style={{ width: 32, height: 32 }}>
                      <FolderKanban size={16} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{cat.categoryName}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>ID #{cat.id}</div>
                    </div>
                  </div>
                  <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                    {cat.description || 'No description provided.'}
                  </p>
                </div>

                {isAdmin && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openEdit(cat)}
                    >
                      <Pencil size={13} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(cat.id)}
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        title={editing ? 'Edit Category' : 'Add Category'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="cat-name">
              Category Name
            </label>
            <input
              id="cat-name"
              className="input"
              required
              placeholder="e.g. Travel"
              value={form.categoryName}
              onChange={(e) => setForm((p) => ({ ...p, categoryName: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="cat-desc">
              Description
            </label>
            <textarea
              id="cat-desc"
              className="textarea"
              rows={3}
              placeholder="Flights, hotels, and client visit expenses"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
