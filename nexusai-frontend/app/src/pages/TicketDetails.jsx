import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { getAuditLogs } from '../services/api'
import '../styles/Dashboard.css'
import '../styles/TicketDetails.css'

export default function TicketDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [ticketData, setTicketData] = useState(null)
  const [userName, setUserName] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    loadTicketData()
    loadUserName()
  }, [id])

  const loadUserName = () => {
    const userStr = localStorage.getItem('user')
    if (userStr) {
      try {
        const user = JSON.parse(userStr)
        setUserName(user.full_name || user.email || 'User')
      } catch (e) {
        setUserName('User')
      }
    }
  }

  const loadTicketData = async () => {
    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const logs = await getAuditLogs(companyId, accessToken, 50)
      const ticket = logs.find(log => log.request_id === id || log.request_id?.includes(id))

      if (ticket) {
        setTicketData({
          key: `t${id.substring(0, 3)}`,
          company: ticket.company_name || 'unknown',
          date: new Date(ticket.timestamp || Date.now()).toLocaleDateString(),
          status: ticket.status?.toLowerCase() || 'pending',
          subject: ticket.subject || 'No subject',
          description: ticket.description || 'No description',
          actor_name: ticket.actor_name || 'Unknown'
        })
      } else {
        setTicketData(null)
      }
    } catch (error) {
      setTicketData(null)
    } finally {
      setLoading(false)
    }
  }

  const meta = ticketData || { key: 't101', company: 'unknown', date: new Date().toLocaleDateString(), status: 'pending' }

  if (loading) {
    return (
      <div className="page-layout">
        <Sidebar type="user" name={userName || t('users.ahmed')} role={t('common.userAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
        <main className="main-content">
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
            <p>{t('common.loading')}</p>
          </div>
        </main>
      </div>
    )
  }

  if (!ticketData) {
    return (
      <div className="page-layout">
        <Sidebar type="user" name={userName || t('users.ahmed')} role={t('common.userAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
        <main className="main-content">
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontSize: '16px', marginBottom: '12px' }}>Ticket not found</p>
              <button className="btn btn-ghost" onClick={() => navigate('/dashboard')}>{t('dashboard.backToDashboard')}</button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const statusLabel = s => {
    if (s === 'progress') return t('common.inProgress')
    if (s === 'pending') return t('common.pending')
    if (s === 'resolved') return t('common.resolved')
    return s
  }
  const statusBadge = s => <span className={`badge badge-${s}`}>{statusLabel(s)}</span>

  const aiSteps = [
    t('dashboard.requestReceived'),
    t('dashboard.classificationStep'),
    t('dashboard.routingStep'),
    t('dashboard.validationComplete'),
  ]

  return (
    <div className="page-layout">
      <Sidebar type="user" name={userName || t('users.ahmed')} role={t('common.userAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
      <main className="main-content">
        <button className="btn btn-ghost btn-sm" style={{ marginBottom: '20px' }} onClick={() => navigate('/dashboard')}>
          {t('dashboard.backToDashboard')}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
          <span style={{ fontSize: '20px', fontFamily: 'Space Grotesk', fontWeight: '700', color: 'var(--text3)' }}>#{id}</span>
          <h1 style={{ fontSize: '22px', fontWeight: '700', flex: 1 }}>{meta.subject}</h1>
          {statusBadge(meta.status)}
        </div>

        <div className="two-col">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="panel">
              <div className="panel-header"><span className="panel-title">{t('dashboard.ticketDetails')}</span></div>
              <div className="panel-body">
                <div className="detail-row"><span className="detail-label">{t('common.company')}</span><span className="detail-val">{meta.company}</span></div>
                <div className="detail-row"><span className="detail-label">{t('dashboard.submitted')}</span><span className="detail-val">{meta.date}</span></div>
                <div className="detail-row"><span className="detail-label">{t('common.status')}</span>{statusBadge(meta.status)}</div>
                <div className="detail-row"><span className="detail-label">{t('dashboard.ticketId')}</span><span className="detail-val">#{id}</span></div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header"><span className="panel-title">{t('dashboard.yourIssue')}</span></div>
              <div className="panel-body">
                <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: '1.7' }}>{meta.description}</p>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="panel ai-panel">
              <div className="panel-header">
                <span className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>🤖</span> {t('home.aiAnalysis')}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '600', background: 'var(--primary-dim)', padding: '3px 8px', borderRadius: '999px' }}>AUTO</span>
              </div>
              <div className="panel-body">
                <div className="ai-flow">
                  {aiSteps.map((step, i, arr) => (
                    <div key={step} className="ai-step">
                      <div className={`ai-dot ${i < 3 ? 'done' : ''}`}>{i < 3 ? '✓' : '⋯'}</div>
                      <div className="ai-step-text">{step}</div>
                      {i < arr.length - 1 && <div className="ai-connector" />}
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: '16px', background: 'var(--bg2)', borderRadius: 'var(--radius)', padding: '12px' }}>
                  <div style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '6px' }}>{t('dashboard.suggestedDepartment')}</div>
                  <div style={{ fontSize: '14px', fontWeight: '600' }}>{t('dashboard.networkTeam')}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text2)', marginTop: '4px' }}>{t('dashboard.confidence')}</div>
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header"><span className="panel-title">{t('dashboard.companyResponse')}</span></div>
              <div className="panel-body">
                {meta.status === 'resolved' ? (
                  <div style={{ background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.2)', borderRadius: 'var(--radius)', padding: '14px' }}>
                    <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--success)', marginBottom: '8px' }}>✓ {t('common.resolved').toUpperCase()}</div>
                    <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: '1.6' }}>{t('dashboard.resolvedMsg')}</p>
                  </div>
                ) : meta.status === 'progress' ? (
                  <div style={{ background: 'var(--primary-dim)', border: '1px solid rgba(79,142,247,0.2)', borderRadius: 'var(--radius)', padding: '14px' }}>
                    <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: '1.6' }}>{t('dashboard.progressMsg')}</p>
                  </div>
                ) : (
                  <p style={{ fontSize: '14px', color: 'var(--text3)', textAlign: 'center', padding: '20px 0' }}>{t('dashboard.awaitingCompany')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
