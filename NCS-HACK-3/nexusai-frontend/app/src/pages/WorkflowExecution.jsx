import { useState } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { executeWorkflow } from '../services/api'
import '../styles/Dashboard.css'

export default function WorkflowExecution() {
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [userRole, setUserRole] = useState('external')
  const [result, setResult] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  const handleExecute = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const response = await executeWorkflow(companyId, accessToken, query, userRole)
      setResult(response)
    } catch (error) {
      // Error executing workflow
      alert(t('management.workflowError'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-layout">
      <Sidebar type="company" name={t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
      <main className="main-content">
        <div className="page-header">
          <h1>{t('management.workflowExecution')}</h1>
          <p>{t('management.workflowExecutionSub')}</p>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.executeWorkflow')}</span>
          </div>
          <div className="panel-body">
            <form onSubmit={handleExecute} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="input-group">
                <label>{t('management.query')}</label>
                <textarea
                  placeholder={t('management.queryPlaceholder')}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  required
                  disabled={loading}
                  rows={4}
                />
              </div>
              <div className="input-group">
                <label>{t('management.userRole')}</label>
                <select
                  value={userRole}
                  onChange={e => setUserRole(e.target.value)}
                  disabled={loading}
                >
                  <option value="external">{t('management.external')}</option>
                  <option value="internal">{t('management.internal')}</option>
                  <option value="worker">{t('management.worker')}</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? t('management.executing') : t('management.execute')}
              </button>
            </form>
          </div>
        </div>

        {result && (
          <div className="panel" style={{ marginTop: '20px' }}>
            <div className="panel-header">
              <span className="panel-title">{t('management.workflowResult')}</span>
              <span className={`badge badge-${result.is_approved ? 'resolved' : 'pending'}`}>
                {result.is_approved ? t('management.approved') : t('management.pending')}
              </span>
            </div>
            <div className="panel-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.traceId')}:</span>
                  <span style={{ fontWeight: '600', fontFamily: 'monospace' }}>{result.trace_id}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.status')}:</span>
                  <span style={{ fontWeight: '600' }}>{result.status}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.finalDecision')}:</span>
                  <span style={{ fontWeight: '600' }}>{result.final_decision}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.departmentRouted')}:</span>
                  <span style={{ fontWeight: '600' }}>{result.department_routed}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.revisionCount')}:</span>
                  <span style={{ fontWeight: '600' }}>{result.revision_count}</span>
                </div>
                {result.actor_name && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text2)' }}>{t('management.actorName')}:</span>
                    <span style={{ fontWeight: '600' }}>{result.actor_name}</span>
                  </div>
                )}
                {result.actor_email && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text2)' }}>{t('management.actorEmail')}:</span>
                    <span style={{ fontWeight: '600' }}>{result.actor_email}</span>
                  </div>
                )}
                {result.expert_proposal && (
                  <div>
                    <span style={{ color: 'var(--text2)' }}>{t('management.expertProposal')}:</span>
                    <pre style={{ background: 'var(--bg2)', padding: '12px', borderRadius: 'var(--radius)', marginTop: '8px', fontSize: '12px', overflow: 'auto' }}>
                      {JSON.stringify(result.expert_proposal, null, 2)}
                    </pre>
                  </div>
                )}
                {result.logs && result.logs.length > 0 && (
                  <div>
                    <span style={{ color: 'var(--text2)' }}>{t('management.logs')}:</span>
                    <ul style={{ marginTop: '8px', paddingLeft: '20px', fontSize: '13px' }}>
                      {result.logs.map((log, index) => (
                        <li key={index} style={{ color: 'var(--text2)' }}>{log}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
