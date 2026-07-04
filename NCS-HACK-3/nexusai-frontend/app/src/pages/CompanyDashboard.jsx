import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { translations } from '../i18n/translations'
import {
  getCompanyDetails,
  getWorkers,
  getAuditLogs,
  getDashboardStatus,
  getWorkersSummary
} from '../services/api'
import '../styles/Dashboard.css'
import '../styles/CompanyDashboard.css'

export default function CompanyDashboard() {
  const [selected, setSelected] = useState(null)
  const [status, setStatus] = useState('pending')
  const [response, setResponse] = useState('')
  const [loading, setLoading] = useState(true)
  const [companyData, setCompanyData] = useState(null)
  const [workers, setWorkers] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [workersSummary, setWorkersSummary] = useState({})
  const [dashboardStatus, setDashboardStatus] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t, lang } = useLanguage()

  const departments = translations[lang]?.departments ?? translations.en.departments

  useEffect(() => {
    loadDashboardData()
  }, [])

  const loadDashboardData = async () => {
    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const [company, workersData, logs, summary, status] = await Promise.all([
        getCompanyDetails(companyId, accessToken),
        getWorkers(companyId, accessToken),
        getAuditLogs(companyId, accessToken, 10),
        getWorkersSummary(companyId, accessToken),
        getDashboardStatus(companyId, accessToken)
      ])

      setCompanyData(company)
      setWorkers(workersData)
      setAuditLogs(logs)
      setWorkersSummary(summary)
      setDashboardStatus(status)
    } catch (error) {
      // Error loading dashboard data
    } finally {
      setLoading(false)
    }
  }

  const ticketList = auditLogs.map((log, index) => ({
    id: `#${log.request_id || index + 1}`,
    key: `t${index + 1}`,
    user: log.actor_name || 'unknown',
    time: log.timestamp ? new Date(log.timestamp).toLocaleDateString() : 'recent',
    status: log.status?.toLowerCase() || 'pending',
    priority: log.priority || 'medium',
    subject: log.subject || 'No subject',
    description: log.description || 'No description'
  }))

  const statusLabel = s => {
    if (s === 'progress') return t('common.inProgress')
    if (s === 'pending') return t('common.pending')
    if (s === 'resolved') return t('common.resolved')
    return s
  }
  const statusBadge = s => <span className={`badge badge-${s}`}>{statusLabel(s)}</span>

  const ticket = selected ? ticketList.find(tk => tk.id === selected) : null

  const wfSteps = [
    { key: 'classification', done: true },
    { key: 'routing', done: true },
    { key: 'validation', done: true },
    { key: 'response', done: false, active: true },
  ]

  if (loading) {
    return (
      <div className="page-layout">
        <Sidebar type="company" name={companyData?.company_name || t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
        <main className="main-content">
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
            <p>{t('common.loading')}</p>
          </div>
        </main>
      </div>
    )
  }

  const totalTickets = auditLogs.length
  const pendingTickets = auditLogs.filter(log => log.status?.toLowerCase() === 'pending').length
  const inProgressTickets = auditLogs.filter(log => log.status?.toLowerCase() === 'progress' || log.status?.toLowerCase() === 'in_progress').length
  const resolvedTickets = auditLogs.filter(log => log.status?.toLowerCase() === 'resolved').length

  return (
    <div className="page-layout">
      <Sidebar type="company" name={companyData?.company_name || t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
      <main className="main-content">
        <div className="page-header">
          <h1>{t('dashboard.companyDashboard')}</h1>
          <p>{t('dashboard.companyDashboardSub')}</p>
        </div>

        <div className="stats-row">
          <div className="stat-card"><div className="stat-label">{t('dashboard.totalTickets')}</div><div className="stat-value">{totalTickets}</div><div className="stat-sub">{t('dashboard.thisMonth')}</div></div>
          <div className="stat-card"><div className="stat-label">{t('common.pending')}</div><div className="stat-value" style={{ color: 'var(--warning)' }}>{pendingTickets}</div><div className="stat-sub">{t('dashboard.needAttention')}</div></div>
          <div className="stat-card"><div className="stat-label">{t('common.inProgress')}</div><div className="stat-value" style={{ color: 'var(--primary)' }}>{inProgressTickets}</div><div className="stat-sub">{t('dashboard.beingHandled')}</div></div>
          <div className="stat-card"><div className="stat-label">{t('common.resolved')}</div><div className="stat-value" style={{ color: 'var(--success)' }}>{resolvedTickets}</div><div className="stat-sub">{t('dashboard.thisMonth')}</div></div>
          <div className="stat-card"><div className="stat-label">{t('dashboard.totalWorkers')}</div><div className="stat-value">{workers.length}</div><div className="stat-sub">{t('dashboard.activeWorkers')}</div></div>
        </div>

        <div className="two-col">
          <div className="panel" style={{ height: 'fit-content' }}>
            <div className="panel-header">
              <span className="panel-title">{t('dashboard.openTickets')}</span>
              <span style={{ fontSize: '12px', color: 'var(--text3)' }}>{t('dashboard.ticketsCount')}</span>
            </div>
            <div className="panel-body" style={{ padding: '0 22px' }}>
              {ticketList.length > 0 ? ticketList.map(tk => (
                <div key={tk.id} className={`ticket-row ${selected === tk.id ? 'selected-ticket' : ''}`} onClick={() => setSelected(tk.id)}>
                  <span className="ticket-id">{tk.id}</span>
                  <div className="ticket-info">
                    <div className="ticket-subject">{tk.subject}</div>
                    <div className="ticket-meta">{tk.user} · {tk.time}</div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-end' }}>
                    {statusBadge(tk.status)}
                    <span className={`priority-dot priority-${tk.priority}`}>{tk.priority}</span>
                  </div>
                </div>
              )) : (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text3)' }}>
                  {t('dashboard.noTickets')}
                </div>
              )}
            </div>
          </div>

          {ticket ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="panel">
                <div className="panel-header">
                  <span className="panel-title">{ticket.id} — {t('dashboard.details')}</span>
                  {statusBadge(ticket.status)}
                </div>
                <div className="panel-body">
                  <p style={{ fontSize: '14px', color: 'var(--text)', fontWeight: '600', marginBottom: '6px' }}>{ticket.subject}</p>
                  <p style={{ fontSize: '13px', color: 'var(--text2)', marginBottom: '16px' }}>{t('dashboard.submittedBy')} {ticket.user} · {ticket.time}</p>
                  <p style={{ fontSize: '13px', color: 'var(--text2)', lineHeight: '1.7' }}>{ticket.description}</p>
                </div>
              </div>

              <div className="panel ai-panel-company">
                <div className="panel-header">
                  <span className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><span>🤖</span>{t('dashboard.aiRecommendation')}</span>
                </div>
                <div className="panel-body">
                  <div className="ai-workflow">
                    {wfSteps.map(step => (
                      <div key={step.key} className={`wf-step ${step.done ? 'done' : ''} ${step.active ? 'active' : ''}`}>
                        <div className="wf-icon">{step.done ? '✓' : '→'}</div>
                        <div className="wf-label">{t(`dashboard.${step.key}`)}</div>
                      </div>
                    ))}
                  </div>
                  <div className="ai-suggestion">
                    <div className="ai-suggestion-label">{t('dashboard.suggestedDepartment')}</div>
                    <select style={{ width: '100%', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 12px', color: 'var(--text)', fontSize: '13px', marginTop: '6px' }}>
                      {departments.map(d => <option key={d}>{d}</option>)}
                    </select>
                  </div>
                  <div style={{ marginTop: '14px' }}>
                    <div className="ai-suggestion-label">{t('dashboard.aiDraftResponse')}</div>
                    <div className="ai-draft">
                      {t('dashboard.aiDraftText', { dept: departments[0] })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="panel">
                <div className="panel-header"><span className="panel-title">{t('dashboard.sendResponse')}</span></div>
                <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div className="input-group">
                    <label>{t('dashboard.responseMessage')}</label>
                    <textarea value={response} onChange={e => setResponse(e.target.value)} placeholder={t('dashboard.responsePlaceholder')} style={{ minHeight: '90px' }} />
                  </div>
                  <div className="input-group">
                    <label>{t('common.attachFile')} ({t('common.optional')})</label>
                    <input type="file" style={{ padding: '8px' }} />
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <select value={status} onChange={e => setStatus(e.target.value)} style={{ flex: 1, background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '9px 12px', color: 'var(--text)', fontSize: '13px' }}>
                      <option value="pending">{t('common.pending')}</option>
                      <option value="progress">{t('common.inProgress')}</option>
                      <option value="resolved">{t('common.resolved')}</option>
                    </select>
                    <button className="btn btn-primary" onClick={() => setSelected(null)}>{t('dashboard.sendResponseBtn')}</button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '320px' }}>
              <div style={{ textAlign: 'center', color: 'var(--text3)' }}>
                <div style={{ fontSize: '40px', marginBottom: '12px' }}>📋</div>
                <p style={{ fontSize: '15px', fontWeight: '600', marginBottom: '6px' }}>{t('dashboard.selectTicket')}</p>
                <p style={{ fontSize: '13px' }}>{t('dashboard.selectTicketSub')}</p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
