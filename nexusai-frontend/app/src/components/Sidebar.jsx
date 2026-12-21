import { Link, useLocation } from 'react-router-dom'
import { useLanguage } from '../context/LanguageContext'

export default function Sidebar({ type = 'user', name, role, isOpen, onToggle }) {
  const loc = useLocation()
  const { t } = useLanguage()

  const userNav = [
    { label: t('dashboard.myTickets'), icon: '🎫', path: '/dashboard' },
    { label: t('dashboard.newRequest'), icon: '✏️', path: '/dashboard?tab=new' },
  ]
  const companyNav = [
    { label: t('dashboard.overview'), icon: '📊', path: '/company/dashboard' },
    { label: t('dashboard.allTicketsNav'), icon: '🎫', path: '/company/dashboard?tab=tickets' },
    { label: t('dashboard.analytics'), icon: '📈', path: '/company/dashboard?tab=analytics' },
    { label: t('management.workers'), icon: '👥', path: '/company/workers' },
    { label: t('management.inventory'), icon: '📦', path: '/company/inventory' },
    { label: t('management.budgets'), icon: '💰', path: '/company/budgets' },
    { label: t('management.employees'), icon: '👔', path: '/company/employees' },
    { label: t('management.customers'), icon: '👤', path: '/company/customers' },
    { label: t('management.auditLogs'), icon: '📋', path: '/company/audit-logs' },
    { label: t('management.policySearch'), icon: '🔍', path: '/company/policy-search' },
    { label: t('management.policyIngestion'), icon: '📄', path: '/company/policy-ingestion' },
    { label: t('management.workflowExecution'), icon: '⚡', path: '/company/workflow' },
    { label: t('management.fileImports'), icon: '📥', path: '/company/imports' },
  ]
  const nav = type === 'company' ? companyNav : userNav

  return (
    <>
      <button 
        className="mobile-menu-btn"
        onClick={onToggle}
        aria-label="Toggle menu"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}>
            <span style={{ fontSize: '20px', color: 'var(--primary)' }}>⬡</span>
            <span style={{ fontFamily: 'Space Grotesk', fontSize: '18px', fontWeight: '700', color: 'var(--text)' }}>
              Nexus<span style={{ color: 'var(--primary)' }}>AI</span>
            </span>
          </Link>
        </div>
        <nav className="sidebar-nav">
          {nav.map(item => (
            <Link key={item.label} to={item.path}
              className={`sidebar-item ${loc.pathname === item.path.split('?')[0] ? 'active' : ''}`}
              onClick={() => window.innerWidth <= 768 && onToggle(false)}>
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar">{(name || 'U')[0].toUpperCase()}</div>
            <div className="user-info">
              <div className="user-name">{name || 'User'}</div>
              <div className="user-role">{role || 'Member'}</div>
            </div>
          </div>
          <Link to="/" className="btn btn-ghost btn-sm btn-full" style={{ marginTop: '8px', justifyContent: 'center' }}>
            {t('common.backToHome')}
          </Link>
        </div>
      </aside>
      {isOpen && <div className="sidebar-overlay" onClick={onToggle} />}
    </>
  )
}
