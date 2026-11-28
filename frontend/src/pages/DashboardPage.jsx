import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  TrendingDown,
  PiggyBank,
  Gauge,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { budgetApi, expenseApi } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatMonthShort,
} from '../utils/format';

const CHART_COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b'];

export default function DashboardPage({ notify }) {
  const currentYear = new Date().getFullYear();
  const [years, setYears] = useState([currentYear]);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [analysis, setAnalysis] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(
    async (yearToLoad) => {
      setLoading(true);
      try {
        const [availYears, yearlyData, alertData, expenseList] = await Promise.all([
          budgetApi.getAvailableYears().catch(() => [yearToLoad]),
          budgetApi.getYearlyAnalysis(yearToLoad),
          budgetApi.getAlerts(yearToLoad).catch(() => []),
          expenseApi.getAll().catch(() => []),
        ]);

        if (Array.isArray(availYears) && availYears.length > 0) {
          setYears(availYears);
        }
        setAnalysis(yearlyData);
        setAlerts(Array.isArray(alertData) ? alertData : []);
        setExpenses(Array.isArray(expenseList) ? expenseList : []);
      } catch (err) {
        notify(err.message || 'Failed to load dashboard data', 'error');
      } finally {
        setLoading(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    loadDashboard(selectedYear);
  }, [selectedYear, loadDashboard]);

  const monthlyChartData = useMemo(() => {
    if (!analysis?.monthlyBreakdown) return [];
    return analysis.monthlyBreakdown.map((m) => ({
      name: formatMonthShort(m.monthName),
      Budget: m.allocatedBudget,
      Spent: m.actualSpent,
    }));
  }, [analysis]);

  const categoryChartData = useMemo(() => {
    if (!analysis?.categoryBreakdown) return [];
    return analysis.categoryBreakdown
      .filter((c) => c.actualSpent > 0)
      .slice(0, 7)
      .map((c) => ({
        name: c.category,
        value: c.actualSpent,
      }));
  }, [analysis]);

  const recentExpenses = useMemo(() => {
    return [...expenses]
      .sort((a, b) => String(b.expenseDate || '').localeCompare(String(a.expenseDate || '')))
      .slice(0, 6);
  }, [expenses]);

  const utilTone =
    analysis?.status === 'OVER_BUDGET'
      ? 'danger'
      : analysis?.status === 'NEAR_LIMIT'
        ? 'warning'
        : 'success';

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Executive Overview</h1>
          <p className="page-subtitle">
            Annual budget health, monthly spend velocity, and top expense categories for{' '}
            {selectedYear}.
          </p>
        </div>

        <div className="header-actions">
          <select
            className="select"
            style={{ width: 120 }}
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            aria-label="Select analysis year"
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
            onClick={() => loadDashboard(selectedYear)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>

          <Link to="/budget-analysis" className="btn btn-primary">
            <span>Full Budget Analysis</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <AlertTriangle size={18} color="var(--warning)" />
            <strong style={{ fontSize: 14 }}>
              Budget Threshold Alerts ({alerts.length})
            </strong>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {alerts.slice(0, 3).map((alert, idx) => (
              <div
                key={`${alert.category}-${alert.month}-${idx}`}
                className={`alert-banner ${alert.severity === 'CRITICAL' ? 'danger' : 'warning'}`}
              >
                <StatusBadge status={alert.severity} />
                <span>{alert.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading && !analysis ? (
        <div className="card empty-state">
          <span className="spinner" />
          <div style={{ marginTop: 10 }}>Loading FY {selectedYear} analytics...</div>
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Annual Budget</span>
                <div className="kpi-icon">
                  <Wallet size={18} />
                </div>
              </div>
              <div className="kpi-value">{formatCurrency(analysis?.annualBudget)}</div>
              <div className="kpi-foot">
                Source: <strong>{analysis?.budgetSource?.replace(/_/g, ' ') || 'NOT SET'}</strong>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Total Spent ({selectedYear})</span>
                <div className="kpi-icon warning">
                  <TrendingDown size={18} />
                </div>
              </div>
              <div className="kpi-value">{formatCurrency(analysis?.totalSpent)}</div>
              <div className="kpi-foot">
                Across <strong>{analysis?.totalExpenseCount ?? 0}</strong> recorded expenses
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Remaining Budget</span>
                <div
                  className={`kpi-icon ${(analysis?.remainingBudget ?? 0) < 0 ? 'danger' : 'success'}`}
                >
                  <PiggyBank size={18} />
                </div>
              </div>
              <div className="kpi-value">{formatCurrency(analysis?.remainingBudget)}</div>
              <div className="kpi-foot">
                Avg/month: <strong>{formatCurrency(analysis?.averageMonthlySpend)}</strong>
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Utilization</span>
                <div className={`kpi-icon ${utilTone}`}>
                  <Gauge size={18} />
                </div>
              </div>
              <div className="kpi-value">{analysis?.utilizationPercentage ?? 0}%</div>
              <div className="kpi-foot">
                <StatusBadge status={analysis?.status} />
                {analysis?.highestSpendingMonth && (
                  <span>Peak: {formatMonthShort(analysis.highestSpendingMonth)}</span>
                )}
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Monthly Budget vs. Actual Spend</h3>
                  <p className="card-subtitle">January – December ({selectedYear})</p>
                </div>
              </div>
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={monthlyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={formatCompactCurrency} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => formatCurrency(v)} />
                    <Legend />
                    <Bar dataKey="Budget" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Spent" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Spending by Category</h3>
                  <p className="card-subtitle">Share of FY {selectedYear} actual expenses</p>
                </div>
              </div>
              {categoryChartData.length === 0 ? (
                <div className="empty-state">No expenses recorded in {selectedYear} yet.</div>
              ) : (
                <div style={{ width: '100%', height: 300 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={categoryChartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={62}
                        outerRadius={100}
                        paddingAngle={3}
                      >
                        {categoryChartData.map((entry, idx) => (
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

          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Recent Expenses</h3>
                <p className="card-subtitle">Latest corporate transactions across all years</p>
              </div>
              <Link to="/expenses" className="btn btn-secondary btn-sm">
                View All Expenses
              </Link>
            </div>
            {recentExpenses.length === 0 ? (
              <div className="empty-state">No expenses found. Add your first expense to begin.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Category</th>
                      <th>Date</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentExpenses.map((exp) => (
                      <tr key={exp.id}>
                        <td style={{ fontWeight: 600 }}>{exp.title}</td>
                        <td>
                          <span className="badge badge-neutral">{exp.category || 'Uncategorized'}</span>
                        </td>
                        <td>{formatDate(exp.expenseDate)}</td>
                        <td className="text-right" style={{ fontWeight: 700 }}>
                          {formatCurrency(exp.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
