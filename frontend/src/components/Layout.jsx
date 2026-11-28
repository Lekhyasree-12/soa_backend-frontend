import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  PieChart,
  Receipt,
  FolderKanban,
  FileBarChart2,
  Users,
  UserCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const BASE_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: BarChart3, end: true },
  { to: '/budget-analysis', label: 'Budget Analysis', icon: PieChart },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/categories', label: 'Categories', icon: FolderKanban },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/users', label: 'Users & Profile', icon: Users },
];

export default function Layout() {
  const { email, role, isAdmin, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = isAdmin
    ? [
        ...BASE_NAV_ITEMS.slice(0, 2),
        { to: '/employee-spending', label: 'Employee Spending', icon: UserCheck },
        ...BASE_NAV_ITEMS.slice(2),
      ]
    : BASE_NAV_ITEMS;

  const initials = (email || 'SW').slice(0, 2).toUpperCase();

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-icon">SW</div>
          <div style={{ flex: 1 }}>
            <div className="brand-title">SpendWise</div>
            <div className="brand-subtitle">Corporate Analytics</div>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            style={{ color: '#e2e8f0', borderColor: 'rgba(255,255,255,0.15)' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav-list">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">{initials}</div>
            <div className="user-meta">
              <div className="user-email" title={email}>
                {email}
              </div>
              <span className={`role-pill ${isAdmin ? 'admin' : ''}`}>{role}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            style={{
              background: 'rgba(255,255,255,0.06)',
              borderColor: 'rgba(255,255,255,0.12)',
              color: '#f8fafc',
            }}
            onClick={() => logout('')}
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                Corporate Expense &amp; Budget Portal
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                Connected via API Gateway (`localhost:8000`)
              </div>
            </div>
          </div>
          <div className="header-actions">
            <span className={`badge ${isAdmin ? 'badge-success' : 'badge-primary'}`}>
              {isAdmin ? 'Admin Access' : 'Employee Access'}
            </span>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
