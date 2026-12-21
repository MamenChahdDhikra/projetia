import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { getWorkers, getWorkersSummary } from '../services/api'
import '../styles/Dashboard.css'

export default function WorkersManagement() {
  const [loading, setLoading] = useState(true)
  const [workers, setWorkers] = useState([])
  const [summary, setSummary] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    loadWorkersData()
  }, [])

  const loadWorkersData = async () => {
    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const [workersData, summaryData] = await Promise.all([
        getWorkers(companyId, accessToken, 100),
        getWorkersSummary(companyId, accessToken)
      ])

      setWorkers(workersData)
      setSummary(summaryData)
    } catch (error) {
      // Error loading workers data
    } finally {
      setLoading(false)
    }
  }

  const filteredWorkers = workers.filter(worker =>
    worker.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    worker.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    worker.department_name?.toLowerCase().includes(searchTerm.toLowerCase())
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
          <h1>{t('management.workers')}</h1>
          <p>{t('management.workersSub')}</p>
        </div>

        <div className="stats-row">
          <div className="stat-card"><div className="stat-label">{t('management.totalWorkers')}</div><div className="stat-value">{workers.length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.available')}</div><div className="stat-value" style={{ color: 'var(--success)' }}>{summary.available || 0}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.onLeave')}</div><div className="stat-value" style={{ color: 'var(--warning)' }}>{summary.on_leave || 0}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.departments')}</div><div className="stat-value">{[...new Set(workers.map(w => w.department_name).filter(Boolean))].length}</div></div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.allWorkers')}</span>
            <input
              type="text"
              placeholder={t('management.searchWorkers')}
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
            {filteredWorkers.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.name')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.email')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.department')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.role')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredWorkers.map(worker => (
                    <tr key={worker.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.name')}>{worker.full_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px', color: 'var(--text2)' }} data-label={t('management.email')}>{worker.email || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.department')}>{worker.department_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.role')}>{worker.job_title || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }} data-label={t('management.status')}>
                        <span className={`badge badge-${worker.availability_status === 'available' ? 'resolved' : 'pending'}`}>
                          {worker.availability_status || 'unknown'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text3)' }}>
                {t('management.noWorkers')}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
