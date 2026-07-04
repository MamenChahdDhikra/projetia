import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { getCompanies, createTicket, getUserTickets } from '../services/api'
import '../styles/Dashboard.css'


export default function UserDashboard() {
  const [tab, setTab] = useState('tickets')
  const [selectedCompany, setSelectedCompany] = useState('')
  const [form, setForm] = useState({ subject: '', description: '' })
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [companies, setCompanies] = useState([])
  const [userTickets, setUserTickets] = useState([])
  const [externalUserId, setExternalUserId] = useState(null)
  const [userName, setUserName] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const navigate = useNavigate()
  const { t } = useLanguage()

  const upd = k => e => setForm({ ...form, [k]: e.target.value })

  useEffect(() => {
    loadCompanies()
    loadExternalUserId()
  }, [])

  useEffect(() => {
    if (externalUserId) {
      loadTickets()
    }
  }, [externalUserId])

  const loadExternalUserId = () => {
    // Try to get external user ID from localStorage (set during login)
    const userId = localStorage.getItem('external_user_id')
    if (userId) {
      setExternalUserId(userId)
    }
    
    // Get user name from localStorage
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

  const loadCompanies = async () => {
    try {
      const data = await getCompanies(10)
      setCompanies(data)
    } catch (error) {
      // Error loading companies
    }
  }

  const loadTickets = async () => {
    if (!externalUserId) return
    try {
      const data = await getUserTickets(externalUserId, 50)
      setUserTickets(data.tickets || [])
    } catch (error) {
      setUserTickets([])
    }
  }

  const handleSubmitTicket = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const accessToken = localStorage.getItem('access_token')
      const companyId = selectedCompany

      if (!companyId) {
        alert(t('dashboard.selectCompany'))
        setSubmitting(false)
        return
      }

      const response = await createTicket(companyId, accessToken, form.subject, form.description, 'medium', externalUserId)

      alert(`${t('dashboard.ticketCreated')}: ${response.ticket_id}`)
      setForm({ subject: '', description: '' })
      setSelectedCompany('')
      setTab('tickets')

      // Reload tickets from backend
      await loadTickets()
    } catch (error) {
      alert(t('dashboard.ticketError'))
    } finally {
      setSubmitting(false)
    }
  }

  const statusLabel = s => {
    if (s === 'progress') return t('common.inProgress')
    if (s === 'pending') return t('common.pending')
    if (s === 'resolved') return t('common.resolved')
    return s
  }
  const statusBadge = s => <span className={`badge badge-${s}`}>{statusLabel(s)}</span>

  return (
    <div className="page-layout">
      <Sidebar type="user" name={userName || t('users.ahmed')} role={t('common.userAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
      <main className="main-content">
        <div className="page-header">
          <h1>{t('dashboard.myPortal')}</h1>
          <p>{t('dashboard.myPortalSub')}</p>
        </div>

        <div className="stats-row">
          <div className="stat-card"><div className="stat-label">{t('dashboard.totalTickets')}</div><div className="stat-value">{userTickets.length}</div><div className="stat-sub">{t('dashboard.allTime')}</div></div>
          <div className="stat-card"><div className="stat-label">{t('common.pending')}</div><div className="stat-value" style={{ color: 'var(--warning)' }}>{userTickets.filter(t => t.status === 'pending').length}</div><div className="stat-sub">{t('dashboard.awaitingResponse')}</div></div>
          <div className="stat-card"><div className="stat-label">{t('common.resolved')}</div><div className="stat-value" style={{ color: 'var(--success)' }}>{userTickets.filter(t => t.status === 'resolved').length}</div><div className="stat-sub">{t('dashboard.thisMonth')}</div></div>
          <div className="stat-card"><div className="stat-label">{t('common.inProgress')}</div><div className="stat-value" style={{ color: 'var(--primary)' }}>{userTickets.filter(t => t.status === 'progress').length}</div><div className="stat-sub">{t('dashboard.active')}</div></div>
        </div>

        <div style={{ display: 'flex', gap: '4px', background: 'var(--bg2)', borderRadius: 'var(--radius)', padding: '4px', width: 'fit-content', marginBottom: '20px' }}>
          {['tickets', 'new'].map(tabKey => (
            <button key={tabKey} onClick={() => setTab(tabKey)}
              style={{ padding: '8px 20px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: '600',
                background: tab === tabKey ? 'var(--surface)' : 'transparent',
                color: tab === tabKey ? 'var(--text)' : 'var(--text2)',
                fontFamily: 'Inter,sans-serif', transition: 'all 0.15s' }}>
              {tabKey === 'tickets' ? t('dashboard.myTickets') : t('dashboard.newRequest')}
            </button>
          ))}
        </div>

        {tab === 'tickets' && (
          <div className="panel">
            <div className="panel-header">
              <span className="panel-title">{t('dashboard.allRequests')}</span>
              <button className="btn btn-primary btn-sm" onClick={() => setTab('new')}>{t('dashboard.newTicket')}</button>
            </div>
            <div className="panel-body" style={{ padding: '0 22px' }}>
              {userTickets.length > 0 ? userTickets.map(ticket => (
                <div key={ticket.id} className="ticket-row" onClick={() => navigate(`/ticket/${ticket.id}`)}>
                  <span className="ticket-id">#{ticket.id.substring(0, 8)}</span>
                  <div className="ticket-info">
                    <div className="ticket-subject">{ticket.subject}</div>
                    <div className="ticket-meta">{ticket.company_id || 'N/A'} · {new Date(ticket.created_at).toLocaleDateString()}</div>
                  </div>
                  {statusBadge(ticket.status)}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text3)" strokeWidth="2"><polyline points="9 18 15 12 9 6" /></svg>
                </div>
              )) : (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text3)' }}>
                  {t('dashboard.noTickets')}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'new' && (
          <div className="two-col">
            <div>
              <div className="panel">
                <div className="panel-header"><span className="panel-title">{t('dashboard.selectCompany')}</span></div>
                <div className="panel-body">
                  <div className="company-grid">
                    {companies.length > 0 ? companies.map(company => (
                      <button key={company.id} className={`company-btn ${selectedCompany === company.id ? 'selected' : ''}`} onClick={() => setSelectedCompany(company.id)}>
                        <span className="company-emoji">🏢</span>{company.company_name}
                      </button>
                    )) : (
                      <p style={{ color: 'var(--text3)', textAlign: 'center', padding: '20px' }}>{t('management.noCompanies')}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div>
              <div className="panel">
                <div className="panel-header"><span className="panel-title">{t('dashboard.describeIssue')}</span></div>
                <div className="panel-body">
                  <form style={{ display: 'flex', flexDirection: 'column', gap: '16px' }} onSubmit={handleSubmitTicket}>
                    {selectedCompany && (
                      <div style={{ background: 'var(--primary-dim)', border: '1px solid rgba(79,142,247,0.2)', borderRadius: 'var(--radius)', padding: '10px 14px', fontSize: '13px', color: 'var(--primary)' }}>
                        {t('dashboard.sendingTo')} <strong>{companies.find(c => c.id === selectedCompany)?.company_name || selectedCompany}</strong>
                      </div>
                    )}
                    <div className="input-group">
                      <label>{t('common.subject')}</label>
                      <input type="text" placeholder={t('dashboard.subjectPlaceholder')} value={form.subject} onChange={upd('subject')} required disabled={submitting} />
                    </div>
                    <div className="input-group">
                      <label>{t('common.description')}</label>
                      <textarea placeholder={t('dashboard.descriptionPlaceholder')} value={form.description} onChange={upd('description')} required disabled={submitting} />
                    </div>
                    <div className="input-group">
                      <label>{t('common.attachFile')} ({t('common.optional')})</label>
                      <input type="file" style={{ padding: '8px' }} disabled={submitting} />
                    </div>
                    <button type="submit" className="btn btn-primary btn-full" disabled={!selectedCompany || submitting}>
                      {submitting ? t('dashboard.submitting') : t('dashboard.submitTicket')}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
