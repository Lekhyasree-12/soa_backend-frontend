import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';
import { budgetApi, categoryApi, expenseApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { formatCurrency, formatDate } from '../utils/format';

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function ExpensesPage({ notify }) {
  const { isAdmin, email: currentUserEmail } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [employeeOptions, setEmployeeOptions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    amount: '',
    category: '',
    expenseDate: todayIso(),
    employeeEmail: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [expList, catList, empStats] = await Promise.all([
        expenseApi.getAll(),
        categoryApi.getAll().catch(() => []),
        isAdmin ? budgetApi.getEmployeeSpending().catch(() => null) : Promise.resolve(null),
      ]);
      setExpenses(Array.isArray(expList) ? expList : []);
      setCategories(Array.isArray(catList) ? catList : []);
      setEmployeeOptions(Array.isArray(empStats?.employees) ? empStats.employees : []);
    } catch (err) {
      notify(err.message || 'Failed to load expenses', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, notify]);

  const refreshCategories = useCallback(async () => {
    try {
      const catList = await categoryApi.getAll();
      setCategories(Array.isArray(catList) ? catList : []);
    } catch {
      // Keep existing categories if refresh fails transiently
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const onCategoriesUpdated = () => {
      refreshCategories();
    };
    window.addEventListener('categories-updated', onCategoriesUpdated);
    return () => window.removeEventListener('categories-updated', onCategoriesUpdated);
  }, [refreshCategories]);

  const createdCategoryNames = useMemo(() => {
    const names = new Set();
    categories.forEach((c) => c.categoryName && names.add(c.categoryName.trim()));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [categories]);

  const availableCategories = useMemo(() => {
    const names = new Set(createdCategoryNames);
    expenses.forEach((e) => e.category && names.add(e.category));
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [createdCategoryNames, expenses]);

  const modalCategoryOptions = useMemo(() => {
    const names = new Set(createdCategoryNames);
    if (editing?.category) {
      names.add(editing.category);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [createdCategoryNames, editing]);

  const availableYears = useMemo(() => {
    const yrs = new Set();
    expenses.forEach((e) => {
      if (e.expenseDate) yrs.add(String(e.expenseDate).slice(0, 4));
    });
    return Array.from(yrs).sort().reverse();
  }, [expenses]);

  const filtered = useMemo(() => {
    return expenses
      .filter((e) => {
        if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
        if (yearFilter !== 'ALL' && !String(e.expenseDate || '').startsWith(yearFilter)) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            String(e.title || '').toLowerCase().includes(q) ||
            String(e.category || '').toLowerCase().includes(q) ||
            String(e.employeeEmail || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => String(b.expenseDate || '').localeCompare(String(a.expenseDate || '')));
  }, [expenses, categoryFilter, yearFilter, search]);

  const filteredTotal = useMemo(
    () => filtered.reduce((acc, item) => acc + Number(item.amount || 0), 0),
    [filtered]
  );

  const openAdd = async () => {
    setEditing(null);
    await refreshCategories();
    setForm({
      title: '',
      amount: '',
      category: createdCategoryNames[0] || '',
      expenseDate: todayIso(),
      employeeEmail: currentUserEmail || '',
    });
    setModalOpen(true);
  };

  const openEdit = async (expense) => {
    setEditing(expense);
    await refreshCategories();
    setForm({
      title: expense.title || '',
      amount: String(expense.amount ?? ''),
      category: expense.category || '',
      expenseDate: expense.expenseDate || todayIso(),
      employeeEmail: expense.employeeEmail || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        amount: Number(form.amount),
        category: form.category.trim(),
        expenseDate: form.expenseDate,
        employeeEmail: (isAdmin ? form.employeeEmail : currentUserEmail || '').trim() || null,
      };
      if (editing) {
        await expenseApi.update(editing.id, payload);
        notify('Expense updated');
      } else {
        await expenseApi.add(payload);
        notify('Expense added');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notify(err.message || 'Could not save expense', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this expense?')) return;
    try {
      await expenseApi.remove(id);
      notify('Expense deleted');
      await loadData();
    } catch (err) {
      notify(err.message || 'Failed to delete expense', 'error');
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Expenses</h1>
          <p className="page-subtitle">
            Record and audit corporate expenditures across categories and fiscal periods.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          <Plus size={16} />
          <span>Add Expense</span>
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Filtered Total</span>
          <div className="kpi-value">{formatCurrency(filteredTotal)}</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Matching Records</span>
          <div className="kpi-value">{filtered.length}</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Average Expense</span>
          <div className="kpi-value">
            {formatCurrency(filtered.length > 0 ? filteredTotal / filtered.length : 0)}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar" style={{ marginBottom: 18 }}>
          <div className="search-box">
            <Search size={16} />
            <input
              className="input"
              placeholder="Search by title or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="select"
            style={{ width: 180 }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="ALL">All Categories</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="select"
            style={{ width: 140 }}
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
          >
            <option value="ALL">All Years</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="empty-state">
            <span className="spinner" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">No expenses match your filters.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Employee</th>
                  <th>Expense Date</th>
                  <th className="text-right">Amount</th>
                  {isAdmin && <th className="text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((exp) => (
                  <tr key={exp.id}>
                    <td style={{ color: 'var(--text-muted)' }}>#{exp.id}</td>
                    <td style={{ fontWeight: 600 }}>{exp.title}</td>
                    <td>
                      <span className="badge badge-neutral">{exp.category || 'Uncategorized'}</span>
                    </td>
                    <td>
                      {exp.employeeEmail ? (
                        <span className="badge badge-primary">{exp.employeeEmail}</span>
                      ) : (
                        <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Unassigned</span>
                      )}
                    </td>
                    <td>{formatDate(exp.expenseDate)}</td>
                    <td className="text-right" style={{ fontWeight: 700 }}>
                      {formatCurrency(exp.amount)}
                    </td>
                    {isAdmin && (
                      <td className="actions-cell">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => openEdit(exp)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => handleDelete(exp.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        title={editing ? 'Update Expense' : 'Add Expense'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group full">
              <label className="form-label" htmlFor="exp-title">
                Expense Title
              </label>
              <input
                id="exp-title"
                className="input"
                required
                placeholder="e.g. AWS Cloud Hosting"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="exp-amount">
                Amount
              </label>
              <input
                id="exp-amount"
                className="input"
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="1250.00"
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="exp-date">
                Date
              </label>
              <input
                id="exp-date"
                className="input"
                type="date"
                required
                value={form.expenseDate}
                onChange={(e) => setForm((p) => ({ ...p, expenseDate: e.target.value }))}
              />
            </div>

            <div className="form-group full">
              <label className="form-label" htmlFor="exp-category">
                Category
              </label>
              <select
                id="exp-category"
                className="select"
                required
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                <option value="" disabled>
                  {modalCategoryOptions.length === 0
                    ? 'No categories available — ask Admin to create one'
                    : 'Select a category...'}
                </option>
                {modalCategoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {modalCategoryOptions.length === 0 && (
                <span style={{ fontSize: 12, color: 'var(--warning)' }}>
                  No categories have been created yet. An Admin must add a category on the
                  Categories page first.
                </span>
              )}
            </div>

            {isAdmin && (
              <div className="form-group full">
                <label className="form-label" htmlFor="exp-employee">
                  Employee Email
                </label>
                <input
                  id="exp-employee"
                  className="input"
                  list="expense-employee-options"
                  type="email"
                  placeholder="employee@company.com"
                  value={form.employeeEmail}
                  onChange={(e) => setForm((p) => ({ ...p, employeeEmail: e.target.value }))}
                />
                <datalist id="expense-employee-options">
                  {employeeOptions.map((emp) => (
                    <option key={emp.email} value={emp.email}>
                      {emp.username} ({emp.role})
                    </option>
                  ))}
                </datalist>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Expense' : 'Add Expense'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
