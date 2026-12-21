import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { getCustomers, upsertCustomer } from '../services/api'
import '../styles/Dashboard.css'

export default function CustomersManagement() {
  const [loading, setLoading] = useState(true)
  const [customers, setCustomers] = useState([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [form, setForm] = useState({ customer_name: '', contact_email: '', status: 'active', custom_attributes: {} })
  const [searchTerm, setSearchTerm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    loadCustomers()
  }, [])

  const loadCustomers = async () => {
    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const data = await getCustomers(companyId, accessToken, 100)
      setCustomers(data)
    } catch (error) {
      // Error loading customers
    } finally {
      setLoading(false)
    }
  }

  const handleAddCustomer = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      await upsertCustomer(companyId, accessToken, form)
      alert(t('management.customerAdded'))
      setForm({ customer_name: '', contact_email: '', status: 'active', custom_attributes: {} })
      setShowAddModal(false)
      loadCustomers()
    } catch (error) {
      // Error adding customer
      alert(t('management.customerError'))
    } finally {
      setSubmitting(false)
    }
  }

  const filteredCustomers = customers.filter(customer =>
    customer.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    customer.contact_email?.toLowerCase().includes(searchTerm.toLowerCase())
  )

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
          <h1>{t('management.customers')}</h1>
          <p>{t('management.customersSub')}</p>
        </div>

        <div className="stats-row">
          <div className="stat-card"><div className="stat-label">{t('management.totalCustomers')}</div><div className="stat-value">{customers.length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.active')}</div><div className="stat-value" style={{ color: 'var(--success)' }}>{customers.filter(c => c.status === 'active').length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.inactive')}</div><div className="stat-value" style={{ color: 'var(--warning)' }}>{customers.filter(c => c.status !== 'active').length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.withEmail')}</div><div className="stat-value">{customers.filter(c => c.contact_email).length}</div></div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.allCustomers')}</span>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input
                type="text"
                placeholder={t('management.searchCustomers')}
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
                {t('management.addCustomer')}
              </button>
            </div>
          </div>
          <div className="panel-body" style={{ padding: '0 22px' }}>
            {filteredCustomers.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.customerName')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.contactEmail')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.status')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.attributes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map(customer => (
                    <tr key={customer.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{customer.customer_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px', color: 'var(--text2)' }}>{customer.contact_email || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>
                        <span className={`badge badge-${customer.status === 'active' ? 'resolved' : 'pending'}`}>
                          {customer.status || 'unknown'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: '13px', color: 'var(--text2)' }}>
                        {customer.custom_attributes ? JSON.stringify(customer.custom_attributes).substring(0, 50) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text3)' }}>
                {t('management.noCustomers')}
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
              <h2 style={{ marginBottom: '16px' }}>{t('management.addCustomer')}</h2>
              <form onSubmit={handleAddCustomer} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="input-group">
                  <label>{t('management.customerName')}</label>
                  <input
                    type="text"
                    value={form.customer_name}
                    onChange={e => setForm({ ...form, customer_name: e.target.value })}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.contactEmail')}</label>
                  <input
                    type="email"
                    value={form.contact_email}
                    onChange={e => setForm({ ...form, contact_email: e.target.value })}
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.status')}</label>
                  <select
                    value={form.status}
                    onChange={e => setForm({ ...form, status: e.target.value })}
                    disabled={submitting}
                  >
                    <option value="active">{t('management.active')}</option>
                    <option value="inactive">{t('management.inactive')}</option>
                  </select>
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
