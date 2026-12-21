import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { getInventory, upsertInventory } from '../services/api'
import '../styles/Dashboard.css'

export default function InventoryManagement() {
  const [loading, setLoading] = useState(true)
  const [inventory, setInventory] = useState([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [form, setForm] = useState({ item_name: '', stock_count: 0, custom_attributes: {} })
  const [searchTerm, setSearchTerm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    loadInventory()
  }, [])

  const loadInventory = async () => {
    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const data = await getInventory(companyId, accessToken, null, 100)
      setInventory(data)
    } catch (error) {
      // Error loading inventory
    } finally {
      setLoading(false)
    }
  }

  const handleAddItem = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      await upsertInventory(companyId, accessToken, form)
      alert(t('management.itemAdded'))
      setForm({ item_name: '', stock_count: 0, custom_attributes: {} })
      setShowAddModal(false)
      loadInventory()
    } catch (error) {
      // Error adding item
      alert(t('management.itemError'))
    } finally {
      setSubmitting(false)
    }
  }

  const filteredInventory = inventory.filter(item =>
    item.item_name?.toLowerCase().includes(searchTerm.toLowerCase())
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
          <h1>{t('management.inventory')}</h1>
          <p>{t('management.inventorySub')}</p>
        </div>

        <div className="stats-row">
          <div className="stat-card"><div className="stat-label">{t('management.totalItems')}</div><div className="stat-value">{inventory.length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.lowStock')}</div><div className="stat-value" style={{ color: 'var(--warning)' }}>{inventory.filter(i => i.stock_count < 10).length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.outOfStock')}</div><div className="stat-value" style={{ color: 'var(--error)' }}>{inventory.filter(i => i.stock_count === 0).length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.totalStock')}</div><div className="stat-value">{inventory.reduce((sum, i) => sum + (i.stock_count || 0), 0)}</div></div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.allItems')}</span>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input
                type="text"
                placeholder={t('management.searchItems')}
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
                {t('management.addItem')}
              </button>
            </div>
          </div>
          <div className="panel-body" style={{ padding: '0 22px' }}>
            {filteredInventory.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.itemName')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.stockCount')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.status')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.attributes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInventory.map(item => (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.itemName')}>{item.item_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.stockCount')}>{item.stock_count || 0}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.status')}>
                        <span className={`badge badge-${item.stock_count > 10 ? 'resolved' : item.stock_count > 0 ? 'progress' : 'pending'}`}>
                          {item.stock_count > 10 ? t('management.inStock') : item.stock_count > 0 ? t('management.lowStock') : t('management.outOfStock')}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: '13px', color: 'var(--text2)' }} data-label={t('management.attributes')}>
                        {item.custom_attributes ? JSON.stringify(item.custom_attributes).substring(0, 50) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text3)' }}>
                {t('management.noItems')}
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
              <h2 style={{ marginBottom: '16px' }}>{t('management.addItem')}</h2>
              <form onSubmit={handleAddItem} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="input-group">
                  <label>{t('management.itemName')}</label>
                  <input
                    type="text"
                    value={form.item_name}
                    onChange={e => setForm({ ...form, item_name: e.target.value })}
                    required
                    disabled={submitting}
                  />
                </div>
                <div className="input-group">
                  <label>{t('management.stockCount')}</label>
                  <input
                    type="number"
                    value={form.stock_count}
                    onChange={e => setForm({ ...form, stock_count: parseInt(e.target.value) || 0 })}
                    required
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
