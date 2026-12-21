import { useState } from 'react'
import Sidebar from '../components/Sidebar'
import { useLanguage } from '../context/LanguageContext'
import { searchPolicies, getPolicies } from '../services/api'
import '../styles/Dashboard.css'

export default function PolicySearch() {
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState([])
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('')
  const [topK, setTopK] = useState(5)
  const [departments, setDepartments] = useState([])
  const [showAllPolicies, setShowAllPolicies] = useState(false)
  const [allPolicies, setAllPolicies] = useState([])
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLanguage()

  const handleSearch = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const data = await searchPolicies(companyId, accessToken, query, department || null, topK)
      setResults(data)
    } catch (error) {
      // Error searching policies
      alert(t('management.searchError'))
    } finally {
      setLoading(false)
    }
  }

  const loadAllPolicies = async () => {
    setLoading(true)
    try {
      const companyId = localStorage.getItem('company_id')
      const accessToken = localStorage.getItem('access_token')

      if (!companyId || !accessToken) {
        setLoading(false)
        return
      }

      const data = await getPolicies(companyId, accessToken, null, 100)
      setAllPolicies(data)
      setDepartments([...new Set(data.map(p => p.department).filter(Boolean))])
      setShowAllPolicies(true)
    } catch (error) {
      // Error loading policies
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-layout">
      <Sidebar type="company" name={t('sidebar.djezzySupport')} role={t('common.companyAccount')} isOpen={sidebarOpen} onToggle={setSidebarOpen} />
      <main className="main-content">
        <div className="page-header">
          <h1>{t('management.policySearch')}</h1>
          <p>{t('management.policySearchSub')}</p>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">{t('management.searchPolicies')}</span>
            <button className="btn btn-ghost btn-sm" onClick={loadAllPolicies}>
              {t('management.viewAllPolicies')}
            </button>
          </div>
          <div className="panel-body">
            <form onSubmit={handleSearch} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="input-group">
                <label>{t('management.query')}</label>
                <input
                  type="text"
                  placeholder={t('management.queryPlaceholder')}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
              <div style={{ display: 'flex', gap: '16px' }}>
                <div className="input-group" style={{ flex: 1 }}>
                  <label>{t('management.department')}</label>
                  <select
                    value={department}
                    onChange={e => setDepartment(e.target.value)}
                    disabled={loading}
                  >
                    <option value="">{t('management.allDepartments')}</option>
                    {departments.map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>
                <div className="input-group" style={{ flex: 1 }}>
                  <label>{t('management.topK')}</label>
                  <input
                    type="number"
                    value={topK}
                    onChange={e => setTopK(parseInt(e.target.value) || 5)}
                    min="1"
                    max="20"
                    disabled={loading}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? t('management.searching') : t('management.search')}
              </button>
            </form>
          </div>
        </div>

        {results.length > 0 && (
          <div className="panel" style={{ marginTop: '20px' }}>
            <div className="panel-header">
              <span className="panel-title">{t('management.searchResults')}</span>
              <span style={{ fontSize: '12px', color: 'var(--text3)' }}>{results.length} {t('management.results')}</span>
            </div>
            <div className="panel-body" style={{ padding: '0 22px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.documentName')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.department')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.score')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.chunk')}</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result, index) => (
                    <tr key={index} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{result.document_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{result.department || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>
                        <span className="badge badge-resolved">{(result.score * 100).toFixed(1)}%</span>
                      </td>
                      <td style={{ padding: '12px 8px', fontSize: '13px', color: 'var(--text2)' }}>
                        {result.chunk_text?.substring(0, 100) || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {showAllPolicies && (
          <div className="panel" style={{ marginTop: '20px' }}>
            <div className="panel-header">
              <span className="panel-title">{t('management.allPolicies')}</span>
              <span style={{ fontSize: '12px', color: 'var(--text3)' }}>{allPolicies.length} {t('management.documents')}</span>
            </div>
            <div className="panel-body" style={{ padding: '0 22px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.documentName')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.department')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.source')}</th>
                    <th style={{ padding: '12px 8px', textAlign: 'left', fontSize: '12px', color: 'var(--text2)', fontWeight: '600' }}>{t('management.uploadedAt')}</th>
                  </tr>
                </thead>
                <tbody>
                  {allPolicies.map(policy => (
                    <tr key={policy.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{policy.document_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{policy.department || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px' }}>{policy.source_name || '-'}</td>
                      <td style={{ padding: '12px 8px', fontSize: '13px', color: 'var(--text2)' }}>
                        {policy.uploaded_at ? new Date(policy.uploaded_at).toLocaleDateString() : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
