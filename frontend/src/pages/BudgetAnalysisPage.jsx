import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  TrendingUp,
  Calendar,
  Layers,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  BarChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { budgetApi, categoryApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import {
  MONTHS,
  formatCompactCurrency,
  formatCurrency,
  formatMonthShort,
} from '../utils/format';

const EMPTY_BUDGET_FORM = {
  year: new Date().getFullYear(),
  month: 0,
  category: 'ALL',
  allocatedAmount: '',
  notes: '',
};

export default function BudgetAnalysisPage({ notify }) {
  const { isAdmin } = useAuth();
  const currentYear = new Date().getFullYear();

  const [activeTab, setActiveTab] = useState('yearly');
  const [years, setYears] = useState([currentYear, currentYear - 1]);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [compareYear, setCompareYear] = useState(currentYear - 1);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);

  const [yearly, setYearly] = useState(null);
  const [monthlyDetail, setMonthlyDetail] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [form, setForm] = useState(EMPTY_BUDGET_FORM);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(
    async (yr, compYr, mth) => {
      setLoading(true);
      try {
        const [availYears, yearlyRes, monthRes, compRes, alertRes, allocRes, catRes] =
          await Promise.all([
            budgetApi.getAvailableYears().catch(() => [yr, compYr]),
            budgetApi.getYearlyAnalysis(yr),
            budgetApi.getMonthlyAnalysis(yr, mth),
            budgetApi.compareYears(yr, compYr),
            budgetApi.getAlerts(yr).catch(() => []),
            budgetApi.getByYear(yr).catch(() => []),
            categoryApi.getAll().catch(() => []),
          ]);

        if (Array.isArray(availYears) && availYears.length > 0) {
          const merged = Array.from(new Set([...availYears, yr, yr - 1])).sort((a, b) => b - a);
          setYears(merged);
        }
        setYearly(yearlyRes);
        setMonthlyDetail(monthRes);
        setComparison(compRes);
        setAlerts(Array.isArray(alertRes) ? alertRes : []);
        setAllocations(Array.isArray(allocRes) ? allocRes : []);
        setCategories(Array.isArray(catRes) ? catRes : []);
      } catch (err) {
        notify(err.message || 'Failed to load budget analysis', 'error');
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    loadData(selectedYear, compareYear, selectedMonth);
  }, [selectedYear, compareYear, selectedMonth, loadData]);

  useEffect(() => {
    const refreshCats = async () => {
      try {
        const catRes = await categoryApi.getAll();
        setCategories(Array.isArray(catRes) ? catRes : []);
      } catch {
        // Ignore transient failure
      }
    };
    window.addEventListener('categories-updated', refreshCats);
    return () => window.removeEventListener('categories-updated', refreshCats);
  }, []);

  const handleYearChange = (newYear) => {
    setSelectedYear(newYear);
    setCompareYear(newYear - 1);
  };

  const openSetModal = async () => {
    try {
      const catRes = await categoryApi.getAll();
      setCategories(Array.isArray(catRes) ? catRes : []);
    } catch {
      // Keep existing categories
    }
    setEditingBudget(null);
    setForm({
      year: selectedYear,
      month: 0,
      category: 'ALL',
      allocatedAmount: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (budget) => {
    setEditingBudget(budget);
    setForm({
      year: budget.year,
      month: budget.month ?? 0,
      category: budget.category || 'ALL',
      allocatedAmount: String(budget.allocatedAmount ?? ''),
      notes: budget.notes || '',
    });
    setModalOpen(true);
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        year: Number(form.year),
        month: Number(form.month),
        category: form.category.trim() || 'ALL',
        allocatedAmount: Number(form.allocatedAmount),
        notes: form.notes.trim(),
      };
      if (editingBudget) {
        await budgetApi.update(editingBudget.id, payload);
        notify('Budget allocation updated');
      } else {
        await budgetApi.set(payload);
        notify('Budget allocation saved');
      }
      setModalOpen(false);
      await loadData(selectedYear, compareYear, selectedMonth);
    } catch (err) {
      notify(err.message || 'Could not save budget', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBudget = async (id) => {
    if (!window.confirm('Delete this budget allocation?')) return;
    try {
      await budgetApi.remove(id);
      notify('Budget allocation deleted');
      await loadData(selectedYear, compareYear, selectedMonth);
    } catch (err) {
      notify(err.message || 'Failed to delete budget', 'error');
    }
  };

  const monthlySeries = useMemo(() => {
    if (!yearly?.monthlyBreakdown) return [];
    return yearly.monthlyBreakdown.map((m) => ({
      name: formatMonthShort(m.monthName),
      Budget: m.allocatedBudget,
      Spent: m.actualSpent,
      Cumulative: m.cumulativeSpent,
    }));
  }, [yearly]);

  const compareSeries = useMemo(() => {
    if (!comparison?.monthlyComparison) return [];
    return comparison.monthlyComparison.map((m) => ({
      name: formatMonthShort(m.monthName),
      [String(comparison.currentYear)]: m.currentYearSpent,
      [String(comparison.previousYear)]: m.previousYearSpent,
    }));
  }, [comparison]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Budget Analysis</h1>
          <p className="page-subtitle">
            Full-year budget tracking, quarterly pacing, category variance, and year-over-year
            comparison.
          </p>
        </div>

        <div className="header-actions">
          <select
            className="select"
            style={{ width: 120 }}
            value={selectedYear}
            onChange={(e) => handleYearChange(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                FY {y}
              </option>
            ))}
          </select>

          {isAdmin && (
            <button type="button" className="btn btn-primary" onClick={openSetModal}>
              <Plus size={16} />
              <span>Set Budget</span>
            </button>
          )}
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'yearly' ? 'active' : ''}`}
          onClick={() => setActiveTab('yearly')}
        >
          Yearly &amp; Monthly
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
          onClick={() => setActiveTab('categories')}
        >
          Category Breakdown
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'compare' ? 'active' : ''}`}
          onClick={() => setActiveTab('compare')}
        >
          Year Comparison
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'allocations' ? 'active' : ''}`}
          onClick={() => setActiveTab('allocations')}
        >
          Budget Allocations ({allocations.length})
        </button>
      </div>

      {loading && !yearly ? (
        <div className="card empty-state">
          <span className="spinner" />
          <div style={{ marginTop: 10 }}>Calculating FY {selectedYear} budget analysis...</div>
        </div>
      ) : (
        <>
          {activeTab === 'yearly' && yearly && (
            <>
              <div className="kpi-grid">
                <div className="kpi-card">
                  <span className="kpi-label">Annual Budget</span>
                  <div className="kpi-value">{formatCurrency(yearly.annualBudget)}</div>
                  <div className="kpi-foot">
                    Source: <strong>{yearly.budgetSource.replace(/_/g, ' ')}</strong>
                  </div>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Actual Spend</span>
                  <div className="kpi-value">{formatCurrency(yearly.totalSpent)}</div>
                  <div className="kpi-foot">
                    {yearly.totalExpenseCount} expenses · Avg{' '}
                    {formatCurrency(yearly.averageMonthlySpend)}/mo
                  </div>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Remaining</span>
                  <div className="kpi-value">{formatCurrency(yearly.remainingBudget)}</div>
                  <div className="kpi-foot">
                    <StatusBadge status={yearly.status} />
                  </div>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Utilization</span>
                  <div className="kpi-value">{yearly.utilizationPercentage}%</div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${
                        yearly.status === 'OVER_BUDGET'
                          ? 'danger'
                          : yearly.status === 'NEAR_LIMIT'
                            ? 'warning'
                            : 'success'
                      }`}
                      style={{ width: `${Math.min(yearly.utilizationPercentage, 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {alerts.length > 0 && (
                <div className="card">
                  <div className="card-header" style={{ marginBottom: 10 }}>
                    <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <AlertTriangle size={17} color="var(--warning)" />
                      <span>Active Threshold Alerts</span>
                    </h3>
                  </div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {alerts.map((a, i) => (
                      <div
                        key={i}
                        className={`alert-banner ${a.severity === 'CRITICAL' ? 'danger' : 'warning'}`}
                      >
                        <StatusBadge status={a.severity} />
                        <span>{a.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">Monthly Budget, Spend &amp; Cumulative Burn</h3>
                    <p className="card-subtitle">FY {selectedYear} pacing across 12 months</p>
                  </div>
                </div>
                <div style={{ width: '100%', height: 320 }}>
                  <ResponsiveContainer>
                    <ComposedChart data={monthlySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tickFormatter={formatCompactCurrency} tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Legend />
                      <Bar dataKey="Budget" fill="#cbd5e1" radius={[5, 5, 0, 0]} />
                      <Bar dataKey="Spent" fill="#4f46e5" radius={[5, 5, 0, 0]} />
                      <Area
                        type="monotone"
                        dataKey="Cumulative"
                        stroke="#06b6d4"
                        fill="rgba(6, 182, 212, 0.14)"
                        strokeWidth={2}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid-4">
                {yearly.quarterlyBreakdown.map((q) => (
                  <div className="card" key={q.quarter}>
                    <div className="kpi-top" style={{ marginBottom: 10 }}>
                      <strong style={{ fontSize: 16 }}>{q.quarter}</strong>
                      <StatusBadge status={q.status} />
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      Spent: <strong style={{ color: 'var(--text-primary)' }}>{formatCurrency(q.actualSpent)}</strong>
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
                      Budget: <strong>{formatCurrency(q.allocatedBudget)}</strong>
                    </div>
                    <div className="progress-track" style={{ marginTop: 10 }}>
                      <div
                        className={`progress-fill ${
                          q.status === 'OVER_BUDGET'
                            ? 'danger'
                            : q.status === 'NEAR_LIMIT'
                              ? 'warning'
                              : 'success'
                        }`}
                        style={{ width: `${Math.min(q.utilizationPercentage, 100)}%` }}
                      />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                      {q.utilizationPercentage}% used · {q.expenseCount} expenses
                    </div>
                  </div>
                ))}
              </div>

              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">12-Month Breakdown</h3>
                    <p className="card-subtitle">Detailed monthly allocation and cumulative spend</p>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th className="text-right">Budget</th>
                        <th className="text-right">Actual Spent</th>
                        <th className="text-right">Cumulative</th>
                        <th className="text-right">Remaining</th>
                        <th className="text-right">Used %</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {yearly.monthlyBreakdown.map((m) => (
                        <tr key={m.month}>
                          <td style={{ fontWeight: 600 }}>{m.monthName}</td>
                          <td className="text-right">{formatCurrency(m.allocatedBudget)}</td>
                          <td className="text-right">{formatCurrency(m.actualSpent)}</td>
                          <td className="text-right">{formatCurrency(m.cumulativeSpent)}</td>
                          <td className="text-right">{formatCurrency(m.remainingBudget)}</td>
                          <td className="text-right">{m.utilizationPercentage}%</td>
                          <td>
                            <StatusBadge status={m.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {monthlyDetail && (
                <div className="card">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Calendar size={17} />
                        <span>Monthly Drilldown — {monthlyDetail.monthName} {monthlyDetail.year}</span>
                      </h3>
                      <p className="card-subtitle">
                        Budget: {formatCurrency(monthlyDetail.monthlyBudget)} · Spent:{' '}
                        {formatCurrency(monthlyDetail.totalSpent)} ({monthlyDetail.utilizationPercentage}%)
                      </p>
                    </div>
                    <select
                      className="select"
                      style={{ width: 160 }}
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    >
                      {MONTHS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {monthlyDetail.categoryBreakdown.length === 0 ? (
                    <div className="empty-state">
                      No expenses or category budgets for {monthlyDetail.monthName} {selectedYear}.
                    </div>
                  ) : (
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Category</th>
                            <th className="text-right">Budget</th>
                            <th className="text-right">Spent</th>
                            <th className="text-right">Remaining</th>
                            <th className="text-right">Used %</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {monthlyDetail.categoryBreakdown.map((c) => (
                            <tr key={c.category}>
                              <td style={{ fontWeight: 600 }}>{c.category}</td>
                              <td className="text-right">{formatCurrency(c.allocatedBudget)}</td>
                              <td className="text-right">{formatCurrency(c.actualSpent)}</td>
                              <td className="text-right">{formatCurrency(c.remainingBudget)}</td>
                              <td className="text-right">{c.utilizationPercentage}%</td>
                              <td>
                                <StatusBadge status={c.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {activeTab === 'categories' && yearly && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Layers size={17} />
                    <span>Category Budget vs. Actual Spend (FY {selectedYear})</span>
                  </h3>
                  <p className="card-subtitle">
                    Compare annual category caps against actual expense totals
                  </p>
                </div>
              </div>
              {yearly.categoryBreakdown.length === 0 ? (
                <div className="empty-state">
                  No category budgets or expenses recorded for {selectedYear}.
                </div>
              ) : (
                <>
                  <div style={{ width: '100%', height: 300, marginBottom: 20 }}>
                    <ResponsiveContainer>
                      <BarChart data={yearly.categoryBreakdown}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                        <YAxis tickFormatter={formatCompactCurrency} tick={{ fontSize: 12 }} />
                        <Tooltip formatter={(v) => formatCurrency(v)} />
                        <Legend />
                        <Bar dataKey="allocatedBudget" name="Budget" fill="#cbd5e1" radius={[5, 5, 0, 0]} />
                        <Bar dataKey="actualSpent" name="Spent" fill="#4f46e5" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th className="text-right">Budget</th>
                          <th className="text-right">Actual Spend</th>
                          <th className="text-right">Remaining</th>
                          <th className="text-right">Share %</th>
                          <th className="text-right">Used %</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {yearly.categoryBreakdown.map((c) => (
                          <tr key={c.category}>
                            <td style={{ fontWeight: 600 }}>{c.category}</td>
                            <td className="text-right">{formatCurrency(c.allocatedBudget)}</td>
                            <td className="text-right">{formatCurrency(c.actualSpent)}</td>
                            <td className="text-right">{formatCurrency(c.remainingBudget)}</td>
                            <td className="text-right">{c.shareOfTotalSpendPercentage}%</td>
                            <td className="text-right">{c.utilizationPercentage}%</td>
                            <td>
                              <StatusBadge status={c.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'compare' && comparison && (
            <>
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <TrendingUp size={17} />
                      <span>
                        Year-over-Year Comparison ({comparison.currentYear} vs.{' '}
                        {comparison.previousYear})
                      </span>
                    </h3>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Compare with:</span>
                    <select
                      className="select"
                      style={{ width: 120 }}
                      value={compareYear}
                      onChange={(e) => setCompareYear(Number(e.target.value))}
                    >
                      {years.map((y) => (
                        <option key={y} value={y}>
                          FY {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="kpi-grid" style={{ marginBottom: 20 }}>
                  <div className="kpi-card">
                    <span className="kpi-label">FY {comparison.currentYear} Spend</span>
                    <div className="kpi-value">{formatCurrency(comparison.currentYearSpent)}</div>
                    <div className="kpi-foot">
                      Budget: {formatCurrency(comparison.currentYearBudget)}
                    </div>
                  </div>
                  <div className="kpi-card">
                    <span className="kpi-label">FY {comparison.previousYear} Spend</span>
                    <div className="kpi-value">{formatCurrency(comparison.previousYearSpent)}</div>
                    <div className="kpi-foot">
                      Budget: {formatCurrency(comparison.previousYearBudget)}
                    </div>
                  </div>
                  <div className="kpi-card">
                    <span className="kpi-label">Spend Difference</span>
                    <div className="kpi-value">{formatCurrency(comparison.spendDifference)}</div>
                    <div className="kpi-foot">
                      Change: <strong>{comparison.spendChangePercentage}%</strong>
                    </div>
                  </div>
                  <div className="kpi-card">
                    <span className="kpi-label">Budget Difference</span>
                    <div className="kpi-value">{formatCurrency(comparison.budgetDifference)}</div>
                    <div className="kpi-foot">
                      Change: <strong>{comparison.budgetChangePercentage}%</strong>
                    </div>
                  </div>
                </div>

                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <BarChart data={compareSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tickFormatter={formatCompactCurrency} tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Legend />
                      <Bar
                        dataKey={String(comparison.previousYear)}
                        fill="#94a3b8"
                        radius={[5, 5, 0, 0]}
                      />
                      <Bar
                        dataKey={String(comparison.currentYear)}
                        fill="#4f46e5"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}

          {activeTab === 'allocations' && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Configured Budgets for FY {selectedYear}</h3>
                  <p className="card-subtitle">
                    Annual (`month = 0`) and monthly overrides across categories
                  </p>
                </div>
                {isAdmin && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={openSetModal}>
                    <Plus size={15} />
                    <span>Set / Add Budget</span>
                  </button>
                )}
              </div>

              {allocations.length === 0 ? (
                <div className="empty-state">
                  No budgets configured for {selectedYear} yet.
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Scope</th>
                        <th>Category</th>
                        <th className="text-right">Allocated Amount</th>
                        <th>Notes</th>
                        {isAdmin && <th className="text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {allocations.map((b) => (
                        <tr key={b.id}>
                          <td style={{ fontWeight: 600 }}>
                            {b.month === 0
                              ? `Annual (${b.year})`
                              : `${MONTHS.find((m) => m.value === b.month)?.label || b.month} ${b.year}`}
                          </td>
                          <td>
                            <span className="badge badge-primary">{b.category}</span>
                          </td>
                          <td className="text-right" style={{ fontWeight: 700 }}>
                            {formatCurrency(b.allocatedAmount)}
                          </td>
                          <td style={{ color: 'var(--text-muted)' }}>{b.notes || '—'}</td>
                          {isAdmin && (
                            <td className="actions-cell">
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => openEditModal(b)}
                                title="Edit budget"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: 'var(--danger)' }}
                                onClick={() => handleDeleteBudget(b.id)}
                                title="Delete budget"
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
          )}
        </>
      )}

      <Modal
        isOpen={modalOpen}
        title={editingBudget ? 'Update Budget Allocation' : 'Set Budget Allocation'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveBudget}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="b-year">
                Year
              </label>
              <input
                id="b-year"
                className="input"
                type="number"
                min={2000}
                max={2100}
                required
                value={form.year}
                onChange={(e) => setForm((p) => ({ ...p, year: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="b-month">
                Period
              </label>
              <select
                id="b-month"
                className="select"
                value={form.month}
                onChange={(e) => setForm((p) => ({ ...p, month: e.target.value }))}
              >
                <option value={0}>Annual (Full Year)</option>
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="b-category">
                Category
              </label>
              <select
                id="b-category"
                className="select"
                required
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                <option value="ALL">ALL (Overall Company Budget)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.categoryName}>
                    {c.categoryName}
                  </option>
                ))}
                {form.category &&
                  form.category !== 'ALL' &&
                  !categories.some((c) => c.categoryName === form.category) && (
                    <option value={form.category}>{form.category}</option>
                  )}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="b-amount">
                Allocated Amount
              </label>
              <input
                id="b-amount"
                className="input"
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="100000"
                value={form.allocatedAmount}
                onChange={(e) => setForm((p) => ({ ...p, allocatedAmount: e.target.value }))}
              />
            </div>

            <div className="form-group full">
              <label className="form-label" htmlFor="b-notes">
                Notes
              </label>
              <textarea
                id="b-notes"
                className="textarea"
                rows={2}
                placeholder="Optional budget notes..."
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingBudget ? 'Update Budget' : 'Save Budget'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
