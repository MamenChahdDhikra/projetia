import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { getAuditLogs } from '../services/api'
import '../styles/Dashboard.css'

export default function AuditLogs() {
  const [loading, setLoading] = useState(true)
  const [logs, setLogs] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    loadAuditLogs()
  }, [])

  const loadAuditLogs = async () => {
    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const data = await getAuditLogs(companyId, accessToken, 100)
      setLogs(data)
    } catch (error) {
      // Error loading audit logs
    } finally {
      setLoading(false)
    }
  }

  const filteredLogs = logs.filter(log =>
    log.request_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.actor_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.department?.toLowerCase().includes(searchTerm.toLowerCase())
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
          <h1>{t('management.auditLogs')}</h1>
          <p>{t('management.auditLogsSub')}</p>
        </div>

        <div className="stats-row">
          <div className="stat-card"><div className="stat-label">{t('management.totalLogs')}</div><div className="stat-value">{logs.length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.approved')}</div><div className="stat-value" style={{ color: 'var(--success)' }}>{logs.filter(l => l.is_approved).length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.pending')}</div><div className="stat-value" style={{ color: 'var(--warning)' }}>{logs.filter(l => !l.is_approved).length}</div></div>
          <div className="stat-card"><div className="stat-label">{t('management.departments')}</div><div className="stat-value">{[...new Set(logs.map(l => l.department).filter(Boolean))].length}</div></div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.allLogs')}</span>
            <input
              type="text"
              placeholder={t('management.searchLogs')}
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
            {filteredLogs.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.requestId')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.actor')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.department')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.status')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.approved')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map(log => (
                    <tr key={log.request_id || log.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{log.request_id || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{log.actor_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{log.department || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>
                        <span className={`badge badge-${log.status?.toLowerCase() === 'approved' ? 'resolved' : log.status?.toLowerCase() === 'pending' ? 'progress' : 'pending'}`}>
                          {log.status || 'unknown'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>
                        <span className={`badge badge-${log.is_approved ? 'resolved' : 'pending'}`}>
                          {log.is_approved ? t('management.yes') : t('management.no')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text3)' }}>
                {t('management.noLogs')}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
