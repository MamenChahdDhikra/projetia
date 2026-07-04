import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { getBudgets, upsertBudget } from '../services/api'
import '../styles/Dashboard.css'

export default function BudgetsManagement() {
  const [loading, setLoading] = useState(true)
  const [budgets, setBudgets] = useState([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [form, setForm] = useState({ department_name: '', allocated_amount: 0, spent_amount: 0, currency: 'USD', notes: '' })
  const [searchTerm, setSearchTerm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    loadBudgets()
  }, [])

  const loadBudgets = async () => {
    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const data = await getBudgets(companyId, accessToken)
      setBudgets(data)
    } catch (error) {
      // Error loading budgets
    } finally {
      setLoading(false)
    }
  }

  const handleAddBudget = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      await upsertBudget(companyId, accessToken, form)
      alert(t('management.budgetAdded'))
      setForm({ department_name: '', allocated_amount: 0, spent_amount: 0, currency: 'USD', notes: '' })
      setShowAddModal(false)
      loadBudgets()
    } catch (error) {
      // Error adding budget
      alert(t('management.budgetError'))
    } finally {
      setSubmitting(false)
    }
  }

  const filteredBudgets = budgets.filter(budget =>
    budget.department_name?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const totalAllocated = budgets.reduce((sum, b) => sum + (b.allocated_amount || 0), 0)
  const totalSpent = budgets.reduce((sum, b) => sum + (b.spent_amount || 0), 0)

  if (loading) {
    return (
      <div className="page-layout">
        <Sidebar type="company" name={t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
        <main className="main-content">
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
            <p>{t('common.loading')}</p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="page-layout">
      <Sidebar type="company" name={t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
      <main className="main-content">
        <div className="page-header">
          <h1>{t('management.budgets')}</h1>
          <p>{t('management.budgetsSub')}</p>
        </div>

        <div className="stats-row">
          <div className="stat-card"><div className="stat-label">{t('management.totalAllocated')}</div><div className="stat-value">{totalAllocated.toLocaleString()}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.totalSpent')}</div><div className="stat-value" style={{ color: 'var(--primary)' }}>{totalSpent.toLocaleString()}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.remaining')}</div><div className="stat-value" style={{ color: 'var(--success)' }}>{(totalAllocated - totalSpent).toLocaleString()}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.departments')}</div><div className="stat-value">{budgets.length}</div></div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.allBudgets')}</span>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input
                type="text"
                placeholder={t('management.searchDepartments')}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 'var(--radius)',
                  border: '1px solid var(--border)',
                  background: 'var(--bg2)',
                  color: 'var(--text)',
                  fontSize: '13px',
                  width: '250px'
                }}
              />
              <button className="btn btn-primary btn-sm" onClick={() => setShowAddModal(true)}>
                {t('management.addBudget')}
              </button>
            </div>
          </div>
          <div className="panel-body" style={{ padding: '0 22px' }}>
            {filteredBudgets.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.department')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.allocated')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.spent')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.remaining')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.usage')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBudgets.map(budget => {
                    const remaining = (budget.allocated_amount || 0) - (budget.spent_amount || 0)
                    const usage = budget.allocated_amount > 0 ? ((budget.spent_amount || 0) / budget.allocated_amount * 100).toFixed(1) : 0
                    return (
                      <tr key={budget.id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.department')}>{budget.department_name || '-'}</td>
                        <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.allocated')}>{budget.allocated_amount?.toLocaleString() || 0} {budget.currency || 'USD'}</td>
                        <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.spent')}>{budget.spent_amount?.toLocaleString() || 0} {budget.currency || 'USD'}</td>
                        <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.remaining')}>{remaining.toLocaleString()} {budget.currency || 'USD'}</td>
                        <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.usage')}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ flex: 1, height: '6px', background: 'var(--bg2)', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{ width: `${Math.min(usage, 100)}%`, height: '100%', background: usage > 90 ? 'var(--error)' : usage > 70 ? 'var(--warning)' : 'var(--success)' }} />
                            </div>
                            <span style={{ fontSize: '12px', color: 'var(--text2)' }}>{usage}%</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text3)' }}>
                {t('management.noBudgets')}
              </div>
            )}
          </div>
        </div>

        {showAddModal && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}>
            <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius)', padding: '24px', width: '400px', maxWidth: '90%' }}>
              <h2 style={{ marginBottom: '16px' }}>{t('management.addBudget')}</h2>
              <form onSubmit={handleAddBudget} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="input-group">
                  <label>{t('management.departmentName')}</label>
                  <input
                    type="text"
                    value={form.department_name}
                    onChange={e => setForm({ ...form, department_name: e.target.value })}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.allocatedAmount')}</label>
                  <input
                    type="number"
                    value={form.allocated_amount}
                    onChange={e => setForm({ ...form, allocated_amount: parseFloat(e.target.value) || 0 })}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.spentAmount')}</label>
                  <input
                    type="number"
                    value={form.spent_amount}
                    onChange={e => setForm({ ...form, spent_amount: parseFloat(e.target.value) || 0 })}
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.currency')}</label>
                  <input
                    type="text"
                    value={form.currency}
                    onChange={e => setForm({ ...form, currency: e.target.value })}
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.notes')}</label>
                  <textarea
                    value={form.notes}
                    onChange={e => setForm({ ...form, notes: e.target.value })}
                    disabled={submitting}
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setShowAddModal(false)} disabled={submitting}>
                    {t('common.cancel')}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? t('management.adding') : t('management.add')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
