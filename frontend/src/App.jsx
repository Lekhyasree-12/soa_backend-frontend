import { useCallback, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Toast from './components/Toast';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import BudgetAnalysisPage from './pages/BudgetAnalysisPage';
import EmployeeSpendPage from './pages/EmployeeSpendPage';
import ExpensesPage from './pages/ExpensesPage';
import CategoriesPage from './pages/CategoriesPage';
import ReportsPage from './pages/ReportsPage';
import UsersPage from './pages/UsersPage';

function AppRoutes() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  return (
    <>
      <Routes>
        {!isAuthenticated ? (
          <>
            <Route path="/login" element={<AuthPage notify={notify} />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </>
        ) : (
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage notify={notify} />} />
            <Route path="/budget-analysis" element={<BudgetAnalysisPage notify={notify} />} />
            <Route
              path="/employee-spending"
              element={
                isAdmin ? <EmployeeSpendPage notify={notify} /> : <Navigate to="/" replace />
              }
            />
            <Route path="/expenses" element={<ExpensesPage notify={notify} />} />
            <Route path="/categories" element={<CategoriesPage notify={notify} />} />
            <Route path="/reports" element={<ReportsPage notify={notify} />} />
            <Route path="/users" element={<UsersPage notify={notify} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        )}
      </Routes>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
