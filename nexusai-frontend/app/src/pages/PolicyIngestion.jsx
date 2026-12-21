import { useState } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { ingestPolicy } from '../services/api'
import '../styles/Dashboard.css'

export default function PolicyIngestion() {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ department: '', source_name: '', file: null })
  const [result, setResult] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      if (!form.file) {
        alert(t('management.fileRequired'))
        setLoading(false)
        return
      }

      const response = await ingestPolicy(companyId, accessToken, form.department, form.source_name, form.file)
      setResult(response)
      alert(`${t('management.policyIngested')}: ${response.chunks_upserted} ${t('management.chunks')}`)
      setForm({ department: '', source_name: '', file: null })
    } catch (error) {
      // Error ingesting policy
      alert(t('management.ingestionError'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-layout">
      <Sidebar type="company" name={t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
      <main className="main-content">
        <div className="page-header">
          <h1>{t('management.policyIngestion')}</h1>
          <p>{t('management.policyIngestionSub')}</p>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.ingestPolicy')}</span>
          </div>
          <div className="panel-body">
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="input-group">
                <label>{t('management.department')}</label>
                <input
                  type="text"
                  placeholder={t('management.departmentPlaceholder')}
                  value={form.department}
                  onChange={e => setForm({ ...form, department: e.target.value })}
                  required
                  disabled={loading}
                />
              </div>
              <div className="input-group">
                <label>{t('management.sourceName')}</label>
                <input
                  type="text"
                  placeholder={t('management.sourceNamePlaceholder')}
                  value={form.source_name}
                  onChange={e => setForm({ ...form, source_name: e.target.value })}
                  required
                  disabled={loading}
                />
              </div>
              <div className="input-group">
                <label>{t('management.policyFile')}</label>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={e => setForm({ ...form, file: e.target.files[0] })}
                  required
                  disabled={loading}
                  style={{ padding: '8px' }}
                />
                <small style={{ color: 'var(--text3)', fontSize: '12px' }}>{t('management.pdfOnly')}</small>
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? t('management.ingesting') : t('management.ingest')}
              </button>
            </form>
          </div>
        </div>

        {result && (
          <div className="panel" style={{ marginTop: '20px' }}>
            <div className="panel-header">
              <span className="panel-title">{t('management.ingestionResult')}</span>
            </div>
            <div className="panel-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.companyId')}:</span>
                  <span style={{ fontWeight: '600' }}>{result.company_id}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.department')}:</span>
                  <span style={{ fontWeight: '600' }}>{result.department}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.filename')}:</span>
                  <span style={{ fontWeight: '600' }}>{result.filename}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.chunksUpserted')}:</span>
                  <span style={{ fontWeight: '600', color: 'var(--success)' }}>{result.chunks_upserted}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.status')}:</span>
                  <span className={`badge badge-${result.status === 'success' ? 'resolved' : 'pending'}`}>
                    {result.status}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.namespace')}:</span>
                  <span style={{ fontWeight: '600', color: 'var(--text2)' }}>{result.namespace}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
