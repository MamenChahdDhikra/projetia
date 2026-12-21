import { useState } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { importWorkers, importCompanyData } from '../services/api'
import '../styles/Dashboard.css'

export default function FileImports() {
  const [loading, setLoading] = useState(false)
  const [importType, setImportType] = useState('workers')
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  const handleImport = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      if (!file) {
        alert(t('management.fileRequired'))
        setLoading(false)
        return
      }

      let response
      if (importType === 'workers') {
        response = await importWorkers(companyId, accessToken, file)
      } else {
        response = await importCompanyData(companyId, accessToken, file)
      }

      setResult(response)
      alert(t('management.importSuccess'))
      setFile(null)
    } catch (error) {
      // Error importing file
      alert(t('management.importError'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-layout">
      <Sidebar type="company" name={t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
      <main className="main-content">
        <div className="page-header">
          <h1>{t('management.fileImports')}</h1>
          <p>{t('management.fileImportsSub')}</p>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.importFile')}</span>
          </div>
          <div className="panel-body">
            <form onSubmit={handleImport} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="input-group">
                <label>{t('management.importType')}</label>
                <select
                  value={importType}
                  onChange={e => setImportType(e.target.value)}
                  disabled={loading}
                >
                  <option value="workers">{t('management.workersCSV')}</option>
                  <option value="company-data">{t('management.companyDataCSV')}</option>
                </select>
              </div>
              <div className="input-group">
                <label>{t('management.csvFile')}</label>
                <input
                  type="file"
                  accept=".csv"
                  onChange={e => setFile(e.target.files[0])}
                  required
                  disabled={loading}
                  style={{ padding: '8px' }}
                />
                <small style={{ color: 'var(--text3)', fontSize: '12px' }}>
                  {importType === 'workers' ? t('management.workersCSVDesc') : t('management.companyDataCSVDesc')}
                </small>
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? t('management.importing') : t('management.import')}
              </button>
            </form>
          </div>
        </div>

        {result && (
          <div className="panel" style={{ marginTop: '20px' }}>
            <div className="panel-header">
              <span className="panel-title">{t('management.importResult')}</span>
            </div>
            <div className="panel-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text2)' }}>{t('management.status')}:</span>
                  <span className="badge badge-resolved">{t('management.success')}</span>
                </div>
                {result.imported_workers !== undefined && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text2)' }}>{t('management.importedWorkers')}:</span>
                    <span style={{ fontWeight: '600', color: 'var(--success)' }}>{result.imported_workers}</span>
                  </div>
                )}
                {result.imported_records && (
                  <div>
                    <span style={{ color: 'var(--text2)' }}>{t('management.importedRecords')}:</span>
                    <div style={{ marginTop: '8px', paddingLeft: '20px' }}>
                      {Object.entries(result.imported_records).map(([key, value]) => (
                        <div key={key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                          <span style={{ color: 'var(--text2)' }}>{key}:</span>
                          <span style={{ fontWeight: '600' }}>{value}</span>
                        </div>
                      ))}
                    </div>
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
