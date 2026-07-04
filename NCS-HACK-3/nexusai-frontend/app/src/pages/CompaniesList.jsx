import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { getCompanies } from '../services/api'
import '../styles/Dashboard.css'

export default function CompaniesList() {
  const [loading, setLoading] = useState(true)
  const [companies, setCompanies] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    loadCompanies()
  }, [])

  const loadCompanies = async () => {
    try {
      const data = await getCompanies(100)
      setCompanies(data)
    } catch (error) {
      // Error loading companies
    } finally {
      setLoading(false)
    }
  }

  const filteredCompanies = companies.filter(company =>
    company.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    company.admin_email?.toLowerCase().includes(searchTerm.toLowerCase())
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
          <h1>{t('management.companies')}</h1>
          <p>{t('management.companiesSub')}</p>
        </div>

        <div className="stats-row">
          <div className="stat-card"><div className="stat-label">{t('management.totalCompanies')}</div><div className="stat-value">{companies.length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.activeCompanies')}</div><div className="stat-value" style={{ color: 'var(--success)' }}>{companies.filter(c => c.status === 'active').length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.totalWorkers')}</div><div className="stat-value">{companies.reduce((sum, c) => sum + (c.worker_count || 0), 0)}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.industries')}</div><div className="stat-value">{[...new Set(companies.map(c => c.industry).filter(Boolean))].length}</div></div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.allCompanies')}</span>
            <input
              type="text"
              placeholder={t('management.searchCompanies')}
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
          </div>
          <div className="panel-body" style={{ padding: '0 22px' }}>
            {filteredCompanies.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.companyName')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.adminEmail')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.industry')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.workers')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCompanies.map(company => (
                    <tr key={company.company_id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{company.company_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px', color: 'var(--text2)' }}>{company.admin_email || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{company.industry || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{company.worker_count || 0}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>
                        <span className={`badge badge-${company.status === 'active' ? 'resolved' : 'pending'}`}>
                          {company.status || 'unknown'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text3)' }}>
                {t('management.noCompanies')}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
