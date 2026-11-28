import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Sparkles,
  FileDown,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { budgetApi, categoryApi, reportApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import {
  formatCompactCurrency,
  formatCurrency,
  formatMonthShort,
} from '../utils/format';

const CHART_COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b'];

export default function ReportsPage({ notify }) {
  const { isAdmin, email } = useAuth();
  const currentYear = new Date().getFullYear();

  const [years, setYears] = useState([currentYear]);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [reports, setReports] = useState([]);
  const [yearly, setYearly] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ category: '', budget: '', totalExpense: '' });

  const reportContainerRef = useRef(null);

  const loadReports = useCallback(
    async (yr) => {
      setLoading(true);
      try {
        const [availYears, repList, yearlyData, catList] = await Promise.all([
          budgetApi.getAvailableYears().catch(() => [yr]),
          reportApi.getAll(),
          budgetApi.getYearlyAnalysis(yr).catch(() => null),
          categoryApi.getAll().catch(() => []),
        ]);
        if (Array.isArray(availYears) && availYears.length > 0) {
          setYears(availYears);
        }
        setReports(Array.isArray(repList) ? repList : []);
        setYearly(yearlyData);
        setCategories(Array.isArray(catList) ? catList : []);
      } catch (err) {
        notify(err.message || 'Failed to load reports dashboard', 'error');
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    loadReports(selectedYear);
  }, [selectedYear, loadReports]);

  useEffect(() => {
    const onCategoriesUpdated = async () => {
      try {
        const catList = await categoryApi.getAll();
        setCategories(Array.isArray(catList) ? catList : []);
      } catch {
        // Ignore transient failure
      }
    };
    window.addEventListener('categories-updated', onCategoriesUpdated);
    return () => window.removeEventListener('categories-updated', onCategoriesUpdated);
  }, []);

  const monthlySeries = useMemo(() => {
    if (!yearly?.monthlyBreakdown) return [];
    return yearly.monthlyBreakdown.map((m) => ({
      name: formatMonthShort(m.monthName),
      Budget: m.allocatedBudget,
      Spent: m.actualSpent,
      Cumulative: m.cumulativeSpent,
    }));
  }, [yearly]);

  const categoryBreakdown = useMemo(() => yearly?.categoryBreakdown || [], [yearly]);

  const categoryPieData = useMemo(() => {
    return categoryBreakdown
      .filter((c) => c.actualSpent > 0)
      .slice(0, 7)
      .map((c) => ({ name: c.category, value: c.actualSpent }));
  }, [categoryBreakdown]);

  const openGenerate = () => {
    setEditing(null);
    setForm({ category: categories[0]?.categoryName || '', budget: '', totalExpense: '' });
    setModalOpen(true);
  };

  const openEdit = (rep) => {
    setEditing(rep);
    setForm({
      category: rep.category || '',
      budget: String(rep.budget ?? ''),
      totalExpense: String(rep.totalExpense ?? ''),
    });
    setModalOpen(true);
  };

  const fillFromAnalysis = (catName) => {
    const match = categoryBreakdown.find((c) => c.category === catName);
    if (!match) return;
    setForm({
      category: match.category,
      budget: String(match.allocatedBudget ?? 0),
      totalExpense: String(match.actualSpent ?? 0),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        category: form.category.trim(),
        budget: Number(form.budget),
        totalExpense: Number(form.totalExpense),
      };
      if (editing) {
        await reportApi.update(editing.id, payload);
        notify('Report updated');
      } else {
        await reportApi.generate(payload);
        notify('Report generated');
      }
      setModalOpen(false);
      await loadReports(selectedYear);
    } catch (err) {
      notify(err.message || 'Could not save report', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this report?')) return;
    try {
      await reportApi.remove(id);
      notify('Report deleted');
      await loadReports(selectedYear);
    } catch (err) {
      notify(err.message || 'Failed to delete report', 'error');
    }
  };

  const handleDownloadPdf = async () => {
    if (!reportContainerRef.current) return;
    setExporting(true);
    try {
      const sections = Array.from(
        reportContainerRef.current.querySelectorAll('[data-pdf-section]')
      );
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const contentWidth = pageWidth - margin * 2;
      let cursorY = margin;

      for (const section of sections) {
        const canvas = await html2canvas(section, {
          scale: 2,
          backgroundColor: '#f4f6fb',
          useCORS: true,
          ignoreElements: (el) => el.getAttribute?.('data-pdf-ignore') === 'true',
        });

        const imgData = canvas.toDataURL('image/png');
        const imgHeight = (canvas.height * contentWidth) / canvas.width;

        if (cursorY !== margin && cursorY + imgHeight > pageHeight - margin) {
          pdf.addPage();
          cursorY = margin;
        }

        if (imgHeight > pageHeight - margin * 2) {
          const scaledHeight = pageHeight - margin * 2;
          const scaledWidth = (canvas.width * scaledHeight) / canvas.height;
          pdf.addImage(imgData, 'PNG', margin, cursorY, scaledWidth, scaledHeight);
          cursorY = pageHeight;
        } else {
          pdf.addImage(imgData, 'PNG', margin, cursorY, contentWidth, imgHeight);
          cursorY += imgHeight + 5;
        }
      }

      pdf.save(`SpendWise_Report_FY${selectedYear}.pdf`);
      notify(`Downloaded SpendWise_Report_FY${selectedYear}.pdf`);
    } catch (err) {
      notify(err.message || 'Failed to export PDF report', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports Dashboard</h1>
          <p className="page-subtitle">
            Visual financial report, category snapshots, and one-click PDF export for FY{' '}
            {selectedYear}.
          </p>
        </div>
        <div className="header-actions">
          <select
            className="select"
            style={{ width: 120 }}
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            aria-label="Select report fiscal year"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                FY {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadReports(selectedYear)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleDownloadPdf}
            disabled={loading || exporting}
          >
            <FileDown size={16} />
            <span>{exporting ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>

          {isAdmin && (
            <button type="button" className="btn btn-primary" onClick={openGenerate}>
              <Plus size={16} />
              <span>Generate Report</span>
            </button>
          )}
        </div>
      </div>

      {loading && !yearly && reports.length === 0 ? (
        <div className="card empty-state">
          <span className="spinner" />
          <div style={{ marginTop: 10 }}>Loading FY {selectedYear} report dashboard...</div>
        </div>
      ) : (
        <div
          ref={reportContainerRef}
          style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
        >
          <div className="card" data-pdf-section="header">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                marginBottom: 18,
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>
                  SpendWise Corporate Expense &amp; Budget Report — FY {selectedYear}
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Prepared for {email} · Generated {new Date().toLocaleDateString()}
                </p>
              </div>
              {yearly && <StatusBadge status={yearly.status} />}
            </div>

            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">Annual Budget</span>
                <div className="kpi-value">{formatCurrency(yearly?.annualBudget)}</div>
                <div className="kpi-foot">
                  Source: {yearly?.budgetSource?.replace(/_/g, ' ') || 'NOT SET'}
                </div>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Total Spent</span>
                <div className="kpi-value">{formatCurrency(yearly?.totalSpent)}</div>
                <div className="kpi-foot">
                  {yearly?.totalExpenseCount ?? 0} expenses recorded
                </div>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Remaining Budget</span>
                <div className="kpi-value">{formatCurrency(yearly?.remainingBudget)}</div>
                <div className="kpi-foot">
                  Avg/mo: {formatCurrency(yearly?.averageMonthlySpend)}
                </div>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Utilization Rate</span>
                <div className="kpi-value">{yearly?.utilizationPercentage ?? 0}%</div>
                <div className="kpi-foot">{reports.length} saved category snapshot(s)</div>
              </div>
            </div>
          </div>

          <div className="grid-2" data-pdf-section="charts-monthly">
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Monthly Budget vs. Spend &amp; Cumulative Burn</h3>
                  <p className="card-subtitle">FY {selectedYear} monthly trend</p>
                </div>
              </div>
              <div style={{ width: '100%', height: 290 }}>
                <ResponsiveContainer>
                  <ComposedChart data={monthlySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={formatCompactCurrency} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => formatCurrency(v)} />
                    <Legend />
                    <Bar
                      dataKey="Budget"
                      fill="#cbd5e1"
                      radius={[5, 5, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="Spent"
                      fill="#4f46e5"
                      radius={[5, 5, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="Cumulative"
                      stroke="#06b6d4"
                      fill="rgba(6, 182, 212, 0.14)"
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Category Spend Distribution</h3>
                  <p className="card-subtitle">Share of FY {selectedYear} actual spend</p>
                </div>
              </div>
              {categoryPieData.length === 0 ? (
                <div className="empty-state">No expenses recorded for FY {selectedYear}.</div>
              ) : (
                <div style={{ width: '100%', height: 290 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={categoryPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={94}
                        paddingAngle={3}
                        isAnimationActive={false}
                      >
                        {categoryPieData.map((entry, idx) => (
                          <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {categoryBreakdown.length > 0 && (
            <div className="card" data-pdf-section="charts-category">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Category Budget vs. Actual Spend</h3>
                  <p className="card-subtitle">FY {selectedYear} category performance</p>
                </div>
              </div>
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={categoryBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={formatCompactCurrency} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => formatCurrency(v)} />
                    <Legend />
                    <Bar
                      dataKey="allocatedBudget"
                      name="Budget"
                      fill="#cbd5e1"
                      radius={[5, 5, 0, 0]}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="actualSpent"
                      name="Spent"
                      fill="#4f46e5"
                      radius={[5, 5, 0, 0]}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {yearly?.quarterlyBreakdown?.length > 0 && (
            <div className="card" data-pdf-section="quarterly">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Quarterly Summary — FY {selectedYear}</h3>
                  <p className="card-subtitle">Q1–Q4 budget pacing and status</p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Quarter</th>
                      <th className="text-right">Budget</th>
                      <th className="text-right">Actual Spent</th>
                      <th className="text-right">Remaining</th>
                      <th className="text-right">Utilization</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {yearly.quarterlyBreakdown.map((q) => (
                      <tr key={q.quarter}>
                        <td style={{ fontWeight: 700 }}>{q.quarter}</td>
                        <td className="text-right">{formatCurrency(q.allocatedBudget)}</td>
                        <td className="text-right">{formatCurrency(q.actualSpent)}</td>
                        <td className="text-right">{formatCurrency(q.remainingBudget)}</td>
                        <td className="text-right">{q.utilizationPercentage}%</td>
                        <td>
                          <StatusBadge status={q.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card" data-pdf-section="saved-reports">
            <div className="card-header">
              <div>
                <h3 className="card-title">Saved Category Reports</h3>
                <p className="card-subtitle">
                  Snapshots persisted in `reportservice` with remaining budget and status
                </p>
              </div>
            </div>
            {reports.length === 0 ? (
              <div className="empty-state">No saved reports found yet.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Category</th>
                      <th className="text-right">Budget</th>
                      <th className="text-right">Total Expense</th>
                      <th className="text-right">Remaining Budget</th>
                      <th>Status</th>
                      {isAdmin && (
                        <th className="text-right" data-pdf-ignore="true">
                          Actions
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {reports.map((rep) => (
                      <tr key={rep.id}>
                        <td style={{ color: 'var(--text-muted)' }}>#{rep.id}</td>
                        <td style={{ fontWeight: 600 }}>{rep.category}</td>
                        <td className="text-right">{formatCurrency(rep.budget)}</td>
                        <td className="text-right">{formatCurrency(rep.totalExpense)}</td>
                        <td className="text-right" style={{ fontWeight: 700 }}>
                          {formatCurrency(rep.remainingBudget)}
                        </td>
                        <td>
                          <StatusBadge status={rep.status} />
                        </td>
                        {isAdmin && (
                          <td className="actions-cell" data-pdf-ignore="true">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => openEdit(rep)}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--danger)' }}
                              onClick={() => handleDelete(rep.id)}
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
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        title={editing ? 'Update Report' : 'Generate Report'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {categoryBreakdown.length > 0 && (
            <div className="alert-banner info">
              <Sparkles size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>
                  Auto-fill from FY {selectedYear} Budget Analysis
                </div>
                <select
                  className="select"
                  defaultValue=""
                  onChange={(e) => e.target.value && fillFromAnalysis(e.target.value)}
                >
                  <option value="">Choose category to prefill...</option>
                  {categoryBreakdown.map((c) => (
                    <option key={c.category} value={c.category}>
                      {c.category} (Budget {formatCurrency(c.allocatedBudget)} / Spent{' '}
                      {formatCurrency(c.actualSpent)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="rep-category">
              Category
            </label>
            <select
              id="rep-category"
              className="select"
              required
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            >
              <option value="" disabled>
                Select a category...
              </option>
              {categories.map((c) => (
                <option key={c.id} value={c.categoryName}>
                  {c.categoryName}
                </option>
              ))}
              {form.category && !categories.some((c) => c.categoryName === form.category) && (
                <option value={form.category}>{form.category}</option>
              )}
            </select>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="rep-budget">
                Budget
              </label>
              <input
                id="rep-budget"
                className="input"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.budget}
                onChange={(e) => setForm((p) => ({ ...p, budget: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="rep-expense">
                Total Expense
              </label>
              <input
                id="rep-expense"
                className="input"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.totalExpense}
                onChange={(e) => setForm((p) => ({ ...p, totalExpense: e.target.value }))}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Report' : 'Generate Report'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
