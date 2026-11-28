import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Award,
  Wallet,
  AlertCircle,
  Search,
  Eye,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { budgetApi, expenseApi } from '../api/client';
import Modal from '../components/Modal';
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatMonthShort,
} from '../utils/format';

const COLORS = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b'];

export default function EmployeeSpendPage({ notify }) {
  const currentYear = new Date().getFullYear();
  const [years, setYears] = useState([currentYear]);
  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedEmail, setSelectedEmail] = useState(null);

  const [assignSelections, setAssignSelections] = useState({});
  const [assigningId, setAssigningId] = useState(null);

  const loadData = useCallback(
    async (yearVal) => {
      setLoading(true);
      try {
        const yearParam = yearVal === 'ALL' ? null : Number(yearVal);
        const [availYears, empData] = await Promise.all([
          budgetApi.getAvailableYears().catch(() => [currentYear]),
          budgetApi.getEmployeeSpending(yearParam),
        ]);
        if (Array.isArray(availYears) && availYears.length > 0) {
          setYears(availYears);
        }
        setData(empData);
      } catch (err) {
        notify(err.message || 'Failed to load employee spending analysis', 'error');
      } finally {
        setLoading(false);
      }
    },
    [currentYear, notify]
  );

  useEffect(() => {
    loadData(selectedYear);
  }, [selectedYear, loadData]);

  const selectedEmployee = useMemo(() => {
    if (!selectedEmail || !data?.employees) return null;
    return data.employees.find((e) => e.email === selectedEmail) || null;
  }, [data, selectedEmail]);

  const filteredEmployees = useMemo(() => {
    const list = data?.employees || [];
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (e) =>
        String(e.username || '').toLowerCase().includes(q) ||
        String(e.email || '').toLowerCase().includes(q) ||
        String(e.role || '').toLowerCase().includes(q)
    );
  }, [data, search]);

  const topSpender = useMemo(() => {
    const list = data?.employees || [];
    return list.find((e) => e.totalSpent > 0) || null;
  }, [data]);

  const barData = useMemo(() => {
    return (data?.employees || [])
      .filter((e) => e.totalSpent > 0)
      .slice(0, 10)
      .map((e) => ({
        name: e.username,
        Spent: e.totalSpent,
      }));
  }, [data]);

  const sharePieData = useMemo(() => {
    const items = (data?.employees || [])
      .filter((e) => e.totalSpent > 0)
      .slice(0, 6)
      .map((e) => ({ name: e.username, value: e.totalSpent }));
    if ((data?.unassignedSpend || 0) > 0) {
      items.push({ name: 'Unassigned (Legacy)', value: data.unassignedSpend });
    }
    return items;
  }, [data]);

  const employeeMonthlyChart = useMemo(() => {
    if (!selectedEmployee?.monthlyBreakdown) return [];
    return selectedEmployee.monthlyBreakdown.map((m) => ({
      name: formatMonthShort(m.monthName),
      Spent: m.totalSpent,
    }));
  }, [selectedEmployee]);

  const handleAssignExpense = async (exp) => {
    const chosenEmail = assignSelections[exp.id] || data?.employees?.[0]?.email;
    if (!chosenEmail) return;
    setAssigningId(exp.id);
    try {
      await expenseApi.update(exp.id, {
        title: exp.title,
        amount: exp.amount,
        category: exp.category,
        expenseDate: exp.expenseDate,
        employeeEmail: chosenEmail,
      });
      notify(`Assigned "${exp.title}" to ${chosenEmail}`);
      await loadData(selectedYear);
    } catch (err) {
      notify(err.message || 'Failed to assign expense', 'error');
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employee Spending Involvement</h1>
          <p className="page-subtitle">
            Admin view of how much each employee has contributed to corporate spending
            {selectedYear === 'ALL' ? ' across all years.' : ` in FY ${selectedYear}.`}
          </p>
        </div>

        <div className="header-actions">
          <select
            className="select"
            style={{ width: 140 }}
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Filter employee spending by year"
          >
            <option value="ALL">All Years</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                FY {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadData(selectedYear)}
            disabled={loading}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="card empty-state">
          <span className="spinner" />
          <div style={{ marginTop: 10 }}>Analyzing employee spending...</div>
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Company Total Spend</span>
                <div className="kpi-icon">
                  <Wallet size={18} />
                </div>
              </div>
              <div className="kpi-value">{formatCurrency(data?.companyTotalSpent)}</div>
              <div className="kpi-foot">
                {selectedYear === 'ALL'
                  ? 'All recorded years'
                  : data?.companyAnnualBudget > 0
                    ? `Annual budget: ${formatCurrency(data.companyAnnualBudget)}`
                    : `FY ${selectedYear} (no annual budget set)`}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Active Spenders</span>
                <div className="kpi-icon success">
                  <Users size={18} />
                </div>
              </div>
              <div className="kpi-value">
                {data?.activeEmployeeCount ?? 0} / {data?.totalRegisteredUsers ?? 0}
              </div>
              <div className="kpi-foot">Registered users with recorded expenses</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Highest Spender</span>
                <div className="kpi-icon warning">
                  <Award size={18} />
                </div>
              </div>
              <div className="kpi-value" style={{ fontSize: 22 }}>
                {topSpender ? topSpender.username : '—'}
              </div>
              <div className="kpi-foot">
                {topSpender
                  ? `${formatCurrency(topSpender.totalSpent)} (${topSpender.shareOfCompanySpendPercentage}% of spend)`
                  : 'No attributed expenses yet'}
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Unassigned Spend</span>
                <div className={`kpi-icon ${(data?.unassignedSpend ?? 0) > 0 ? 'danger' : 'success'}`}>
                  <AlertCircle size={18} />
                </div>
              </div>
              <div className="kpi-value">{formatCurrency(data?.unassignedSpend)}</div>
              <div className="kpi-foot">
                {data?.unassignedExpenseCount ?? 0} expenses without employee email
              </div>
            </div>
          </div>

          {data?.unassignedExpenses?.length > 0 && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <AlertCircle size={17} color="var(--warning)" />
                    <span>Unassigned Expenses ({data.unassignedExpenses.length})</span>
                  </h3>
                  <p className="card-subtitle">
                    These expenses were added before employee tracking was enabled. Assign them to
                    an employee below to include them in individual analytics.
                  </p>
                </div>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Category</th>
                      <th>Date</th>
                      <th className="text-right">Amount</th>
                      <th>Assign Employee</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.unassignedExpenses.map((exp) => (
                      <tr key={exp.id}>
                        <td style={{ fontWeight: 600 }}>{exp.title}</td>
                        <td>
                          <span className="badge badge-neutral">{exp.category}</span>
                        </td>
                        <td>{formatDate(exp.expenseDate)}</td>
                        <td className="text-right" style={{ fontWeight: 700 }}>
                          {formatCurrency(exp.amount)}
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{ minWidth: 210 }}
                            value={assignSelections[exp.id] || data?.employees?.[0]?.email || ''}
                            onChange={(e) =>
                              setAssignSelections((prev) => ({
                                ...prev,
                                [exp.id]: e.target.value,
                              }))
                            }
                          >
                            {(data?.employees || []).map((emp) => (
                              <option key={emp.email} value={emp.email}>
                                {emp.username} ({emp.email})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={assigningId === exp.id}
                            onClick={() => handleAssignExpense(exp)}
                          >
                            <UserPlus size={14} />
                            <span>{assigningId === exp.id ? 'Assigning...' : 'Assign'}</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Spend by Employee</h3>
                  <p className="card-subtitle">Top spending employees</p>
                </div>
              </div>
              {barData.length === 0 ? (
                <div className="empty-state">No employee-attributed expenses in this period.</div>
              ) : (
                <div style={{ width: '100%', height: 290 }}>
                  <ResponsiveContainer>
                    <BarChart data={barData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tickFormatter={formatCompactCurrency} tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(v) => formatCurrency(v)} />
                      <Bar dataKey="Spent" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Company Spend Involvement Share</h3>
                  <p className="card-subtitle">Proportion of total expenditure</p>
                </div>
              </div>
              {sharePieData.length === 0 ? (
                <div className="empty-state">No spending recorded for this period.</div>
              ) : (
                <div style={{ width: '100%', height: 290 }}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={sharePieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={95}
                        paddingAngle={3}
                      >
                        {sharePieData.map((entry, idx) => (
                          <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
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
                <h3 className="card-title">Employee Spending Breakdown</h3>
                <p className="card-subtitle">
                  Click Inspect on any employee to view their individual spending analytics
                </p>
              </div>
              <div className="search-box" style={{ maxWidth: 280 }}>
                <Search size={16} />
                <input
                  className="input"
                  placeholder="Filter by name, email, role..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            {filteredEmployees.length === 0 ? (
              <div className="empty-state">No matching employees found.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Role</th>
                      <th className="text-right">Expenses</th>
                      <th className="text-right">Total Spent</th>
                      <th style={{ minWidth: 160 }}>Company Spend Share</th>
                      {selectedYear !== 'ALL' && data?.companyAnnualBudget > 0 && (
                        <th className="text-right">% of Budget</th>
                      )}
                      <th>Top Category</th>
                      <th className="text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEmployees.map((emp) => (
                      <tr key={emp.email}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{emp.username}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{emp.email}</div>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              emp.role === 'ADMIN' ? 'badge-success' : 'badge-primary'
                            }`}
                          >
                            {emp.role}
                          </span>
                        </td>
                        <td className="text-right">{emp.expenseCount}</td>
                        <td className="text-right" style={{ fontWeight: 700 }}>
                          {formatCurrency(emp.totalSpent)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div className="progress-track" style={{ flex: 1 }}>
                              <div
                                className="progress-fill"
                                style={{
                                  width: `${Math.min(emp.shareOfCompanySpendPercentage, 100)}%`,
                                }}
                              />
                            </div>
                            <span style={{ fontSize: 12.5, fontWeight: 600, minWidth: 46 }}>
                              {emp.shareOfCompanySpendPercentage}%
                            </span>
                          </div>
                        </td>
                        {selectedYear !== 'ALL' && data?.companyAnnualBudget > 0 && (
                          <td className="text-right">{emp.shareOfAnnualBudgetPercentage}%</td>
                        )}
                        <td>
                          {emp.topCategory ? (
                            <span className="badge badge-neutral">
                              {emp.topCategory} ({formatCurrency(emp.topCategorySpend)})
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td className="actions-cell">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setSelectedEmail(emp.email)}
                          >
                            <Eye size={14} />
                            <span>Inspect</span>
                          </button>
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

      <Modal
        isOpen={Boolean(selectedEmployee)}
        title={
          selectedEmployee
            ? `${selectedEmployee.username} — Individual Spending Analytics`
            : ''
        }
        onClose={() => setSelectedEmail(null)}
        wide
      >
        {selectedEmployee && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div>
                <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                  {selectedEmployee.email}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                  Period: {selectedYear === 'ALL' ? 'All Years' : `FY ${selectedYear}`}
                </div>
              </div>
              <span
                className={`badge ${
                  selectedEmployee.role === 'ADMIN' ? 'badge-success' : 'badge-primary'
                }`}
              >
                {selectedEmployee.role}
              </span>
            </div>

            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">Total Spent</span>
                <div className="kpi-value" style={{ fontSize: 22 }}>
                  {formatCurrency(selectedEmployee.totalSpent)}
                </div>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Expenses</span>
                <div className="kpi-value" style={{ fontSize: 22 }}>
                  {selectedEmployee.expenseCount}
                </div>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Average Expense</span>
                <div className="kpi-value" style={{ fontSize: 22 }}>
                  {formatCurrency(selectedEmployee.averageExpense)}
                </div>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Company Spend Share</span>
                <div className="kpi-value" style={{ fontSize: 22 }}>
                  {selectedEmployee.shareOfCompanySpendPercentage}%
                </div>
                {selectedYear !== 'ALL' && data?.companyAnnualBudget > 0 && (
                  <div className="kpi-foot">
                    {selectedEmployee.shareOfAnnualBudgetPercentage}% of annual budget
                  </div>
                )}
              </div>
            </div>

            {selectedEmployee.expenseCount === 0 ? (
              <div className="empty-state">
                No expenses recorded under <strong>{selectedEmployee.email}</strong> for this period.
              </div>
            ) : (
              <>
                <div>
                  <h4 style={{ margin: '0 0 10px', fontSize: 14.5 }}>Monthly Spending Trend</h4>
                  <div style={{ width: '100%', height: 220 }}>
                    <ResponsiveContainer>
                      <BarChart data={employeeMonthlyChart}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis tickFormatter={formatCompactCurrency} tick={{ fontSize: 12 }} />
                        <Tooltip formatter={(v) => formatCurrency(v)} />
                        <Bar dataKey="Spent" fill="#4f46e5" radius={[5, 5, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div>
                  <h4 style={{ margin: '0 0 10px', fontSize: 14.5 }}>Category Breakdown</h4>
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th className="text-right">Count</th>
                          <th className="text-right">Spent</th>
                          <th className="text-right">Share of Employee Spend</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedEmployee.categoryBreakdown.map((cat) => (
                          <tr key={cat.category}>
                            <td style={{ fontWeight: 600 }}>{cat.category}</td>
                            <td className="text-right">{cat.expenseCount}</td>
                            <td className="text-right" style={{ fontWeight: 700 }}>
                              {formatCurrency(cat.totalSpent)}
                            </td>
                            <td className="text-right">{cat.shareOfEmployeeSpendPercentage}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h4 style={{ margin: '0 0 10px', fontSize: 14.5 }}>
                    Recorded Expenses ({selectedEmployee.expenses.length})
                  </h4>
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
                        {selectedEmployee.expenses.map((exp) => (
                          <tr key={exp.id}>
                            <td style={{ fontWeight: 600 }}>{exp.title}</td>
                            <td>
                              <span className="badge badge-neutral">{exp.category}</span>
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
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
