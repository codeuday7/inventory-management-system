import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Download, FileText, Package, Search, X, Zap } from 'lucide-react';
import api from '../api/client';

export default function CommandPalette({
  isOpen,
  onClose,
  isAdmin,
  onNavigate,
  onQuickStock,
  onExportAuditPdf,
  onExportLowStockCsv,
  onSelectProductSearch,
}) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  // Debounced live product search
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ limit: 5, status: 'active' });
        if (query.trim()) params.set('search', query.trim());
        const res = await api.get(`/products?${params.toString()}`);
        setProducts(res.data.data || []);
      } catch {
        setProducts([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query, isOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();

    const quickActions = [
      {
        id: 'act-in',
        group: 'Quick Actions',
        label: 'Quick Stock In',
        hint: 'Add inventory',
        icon: Zap,
        run: () => onQuickStock('in'),
      },
      {
        id: 'act-out',
        group: 'Quick Actions',
        label: 'Quick Stock Out',
        hint: 'Dispatch stock',
        icon: Zap,
        run: () => onQuickStock('out'),
      },
      {
        id: 'act-pdf',
        group: 'Quick Actions',
        label: 'Export Audit PDF',
        hint: 'Transactions report',
        icon: FileText,
        run: () => onExportAuditPdf(),
      },
      {
        id: 'act-csv',
        group: 'Quick Actions',
        label: 'Export Low-Stock CSV',
        hint: 'Reorder sheet',
        icon: Download,
        run: () => onExportLowStockCsv(),
      },
    ];

    const navPages = [
      { id: 'nav-dashboard', group: 'Navigate', label: 'Dashboard', page: 'dashboard' },
      { id: 'nav-products', group: 'Navigate', label: 'Products', page: 'products' },
      { id: 'nav-categories', group: 'Navigate', label: 'Categories', page: 'categories' },
      { id: 'nav-suppliers', group: 'Navigate', label: 'Suppliers', page: 'suppliers' },
      { id: 'nav-stock', group: 'Navigate', label: 'Stock Management', page: 'stock' },
      { id: 'nav-transactions', group: 'Navigate', label: 'Transactions', page: 'transactions' },
      ...(isAdmin ? [{ id: 'nav-users', group: 'Navigate', label: 'Users', page: 'users' }] : []),
    ].map((n) => ({
      ...n,
      hint: 'Go to page',
      icon: ArrowRight,
      run: () => onNavigate(n.page),
    }));

    const productItems = products.map((p) => ({
      id: `prod-${p._id}`,
      group: 'Products',
      label: `${p.sku} — ${p.name}`,
      hint: `${p.currentStock} ${p.unit}`,
      icon: Package,
      run: () => onSelectProductSearch(p.sku),
    }));

    const filteredActions = q
      ? [...quickActions, ...navPages].filter((i) => i.label.toLowerCase().includes(q))
      : [...quickActions, ...navPages];

    return [...productItems, ...filteredActions];
  }, [query, products, isAdmin, onNavigate, onQuickStock, onExportAuditPdf, onExportLowStockCsv, onSelectProductSearch]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  if (!isOpen) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].run();
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 560, padding: 0, overflow: 'hidden' }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '14px 16px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <Search size={17} color="#22D3EE" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products by name/SKU, or run a quick action…"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              boxShadow: 'none',
              padding: 0,
              fontSize: '0.95rem',
            }}
          />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <div style={{ maxHeight: 360, overflowY: 'auto', padding: 8 }}>
          {items.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No matching products or commands.
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: 8,
                    border: isSelected ? '1px solid var(--cyan-border)' : '1px solid transparent',
                    background: isSelected ? 'var(--cyan-dim)' : 'transparent',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    marginBottom: 2,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.86rem' }}>
                    <Icon size={15} color={isSelected ? '#22D3EE' : '#94A3B8'} />
                    <span>{item.label}</span>
                  </span>
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {item.group} · {item.hint}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div
          style={{
            padding: '8px 14px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '0.72rem',
            color: 'var(--text-muted)',
          }}
        >
          <span>↑↓ Navigate · Enter Select</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
}

