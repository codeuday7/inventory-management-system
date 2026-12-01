import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  FolderKanban,
  Truck,
  ArrowLeftRight,
  History,
  Users,
  Search,
  Bell,
  HelpCircle,
  LogOut,
  Menu,
  User as UserIcon,
  X,
} from 'lucide-react';
import api, { downloadFile, getErrorMessage, invalidateDashboardCache, setUnauthorizedHandler } from './api/client';
import ToastContainer from './components/ToastContainer';
import CommandPalette from './components/CommandPalette';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ProductsPage from './pages/ProductsPage';
import CategoriesPage from './pages/CategoriesPage';
import SuppliersPage from './pages/SuppliersPage';
import StockPage from './pages/StockPage';
import TransactionsPage from './pages/TransactionsPage';
import UsersPage from './pages/UsersPage';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'products', label: 'Products', icon: Package },
  { key: 'categories', label: 'Categories', icon: FolderKanban },
  { key: 'suppliers', label: 'Suppliers', icon: Truck },
  { key: 'stock', label: 'Stock Management', icon: ArrowLeftRight },
  { key: 'transactions', label: 'Transactions', icon: History },
  { key: 'users', label: 'Users', icon: Users, adminOnly: true },
];

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('ims_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [page, setPage] = useState('dashboard');
  const [stockInitialOp, setStockInitialOp] = useState('in');
  const [globalSearch, setGlobalSearch] = useState('');
  const [showPalette, setShowPalette] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [toasts, setToasts] = useState([]);
  const searchInputRef = useRef(null);

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setPage('dashboard');
      addToast('Session expired or invalidated. Please sign in again.', 'error');
    });
  }, [addToast]);

  // Global Cmd+K / Ctrl+K shortcut to open Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Stateless logout: client discards token regardless
    } finally {
      localStorage.removeItem('ims_token');
      localStorage.removeItem('ims_user');
      invalidateDashboardCache();
      setUser(null);
      setPage('dashboard');
      addToast('Logged out successfully.', 'info');
    }
  };

  const handleCommandSearchSubmit = (e) => {
    e.preventDefault();
    setPage('products');
  };

  if (!user) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <LoginPage
          onLoginSuccess={(loggedUser) => {
            setUser(loggedUser);
            setPage('dashboard');
            addToast(`Welcome back, ${loggedUser.name}`, 'success');
          }}
        />
      </>
    );
  }

  const isAdmin = user.role === 'admin';
  const visibleNav = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const activeItem = visibleNav.find((item) => item.key === page) || visibleNav[0];

  return (
    <div className="app-shell">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Mobile & Tablet Drawer Backdrop */}
      {mobileNavOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Floating Frosted-Glass Left Sidebar */}
      <aside className={`sidebar ${mobileNavOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div>
            <span className="brand-stx">STX</span>{' '}
            <span className="brand-inv">Inventory</span>
          </div>
          <button
            type="button"
            className="icon-btn mobile-close-btn"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = page === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  setPage(item.key);
                  setMobileNavOpen(false);
                }}
              >
                <span className="nav-item-left">
                  <Icon size={17} />
                  <span>{item.label}</span>
                </span>
                {isActive && <span className="nav-active-dot" />}
              </button>
            );
          })}
        </nav>

        {/* Bottom Pinned User Card */}
        <div className="sidebar-user-card">
          <div className="user-info">
            <div className="user-avatar">
              <UserIcon size={16} />
              <span className="online-dot" title="Online" />
            </div>
            <div className="user-meta">
              <div className="user-name" title={user.name}>{user.name}</div>
              <div className="user-role">{user.role}</div>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn-danger"
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
          >
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-wrapper">
        {/* Top Command Bar */}
        <header className="topbar">
          <div className="topbar-title-wrap">
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={17} />
            </button>
            <h1 className="topbar-title">{activeItem?.label || 'DASHBOARD'}</h1>
            <span className={`pill-badge topbar-role-badge ${isAdmin ? 'pill-cyan' : 'pill-amber'}`}>
              {isAdmin ? 'ADMIN TELEMETRY' : 'STAFF TERMINAL'}
            </span>
          </div>

          <div className="topbar-actions">
            <form
              className="cmd-search"
              onSubmit={handleCommandSearchSubmit}
              onClick={() => setShowPalette(true)}
            >
              <Search size={15} color="#64748B" />
              <input
                ref={searchInputRef}
                type="text"
                readOnly
                placeholder="Search stock, SKUs..."
                value={globalSearch}
                style={{ cursor: 'pointer' }}
              />
              <span className="kbd-badge">⌘K</span>
            </form>

            <button
              type="button"
              className="icon-btn"
              title="View Low Stock Alerts"
              onClick={() => setPage('dashboard')}
            >
              <Bell size={16} />
              <span className="bell-dot" />
            </button>

            <button
              type="button"
              className="icon-btn"
              title="Keyboard Shortcuts & Help"
              onClick={() => setShowHelp(true)}
            >
              <HelpCircle size={16} />
            </button>
          </div>
        </header>

        <main>
          {page === 'dashboard' && <DashboardPage user={user} addToast={addToast} />}
          {page === 'products' && (
            <ProductsPage user={user} addToast={addToast} externalSearch={globalSearch} />
          )}
          {page === 'categories' && <CategoriesPage user={user} addToast={addToast} />}
          {page === 'suppliers' && <SuppliersPage user={user} addToast={addToast} />}
          {page === 'stock' && (
            <StockPage user={user} addToast={addToast} initialOperation={stockInitialOp} />
          )}
          {page === 'transactions' && <TransactionsPage user={user} addToast={addToast} />}
          {page === 'users' && isAdmin && <UsersPage user={user} addToast={addToast} />}
        </main>
      </div>

      {/* ⌘K Command Palette */}
      <CommandPalette
        isOpen={showPalette}
        onClose={() => setShowPalette(false)}
        isAdmin={isAdmin}
        onNavigate={(targetPage) => setPage(targetPage)}
        onQuickStock={(op) => {
          setStockInitialOp(op);
          setPage('stock');
        }}
        onExportAuditPdf={async () => {
          try {
            const name = await downloadFile('/transactions/export?format=pdf', 'transactions-audit.pdf');
            addToast(`Exported ${name}`, 'success');
          } catch (err) {
            addToast(getErrorMessage(err), 'error');
          }
        }}
        onExportLowStockCsv={async () => {
          try {
            const name = await downloadFile('/dashboard/low-stock/export?format=csv', 'low-stock-report.csv');
            addToast(`Exported ${name}`, 'success');
          } catch (err) {
            addToast(getErrorMessage(err), 'error');
          }
        }}
        onSelectProductSearch={(sku) => {
          setGlobalSearch(sku);
          setPage('products');
        }}
      />

      {/* Shortcuts / Help Modal */}
      {showHelp && (
        <div className="modal-backdrop" onClick={() => setShowHelp(false)}>
          <div className="modal-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h3 className="card-title">STX Telemetry Shortcuts</h3>
              <button type="button" className="icon-btn" onClick={() => setShowHelp(false)}>
                <X size={15} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.86rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Focus Global Product Search</span>
                <span className="kbd-badge">Ctrl+K / ⌘K</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Stock In / Out</span>
                <span className="pill-badge pill-cyan">Admin & Staff</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Stock Adjustment & User Admin</span>
                <span className="pill-badge pill-amber">Admin Only</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
