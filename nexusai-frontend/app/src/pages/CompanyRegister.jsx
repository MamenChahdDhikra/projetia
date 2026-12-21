import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useLanguage } from '../context/LanguageContext'
import { registerCompany } from '../services/api'
import '../styles/Auth.css'

export default function CompanyRegister() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ 
    companyName: '', 
    adminEmail: '', 
    password: '', 
    workersFile: null,
    companyDataFile: null,
    policyFiles: [],
    policyDepartment: 'General',
    policySourceName: 'company-policy'
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState({
    workers: false,
    companyData: false,
    policies: false
  })
  const { t } = useLanguage()

  const handleFileChange = (field, file) => {
    setForm({ ...form, [field]: file })
  }

  const handlePolicyFilesChange = (files) => {
    setForm({ ...form, policyFiles: Array.from(files) })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      // Validate required files
      if (!form.workersFile) {
        throw new Error(t('auth.workersFileRequired'))
      }

      // Create FormData for file upload
      const formData = new FormData()
      formData.append('company_name', form.companyName)
      formData.append('admin_email', form.adminEmail)
      formData.append('password', form.password)
      formData.append('workers_file', form.workersFile)
      
      if (form.companyDataFile) {
        formData.append('company_data_file', form.companyDataFile)
      }
      
      if (form.policyFiles.length > 0) {
        form.policyFiles.forEach(file => {
          formData.append('policy_files', file)
        })
        formData.append('policy_department', form.policyDepartment)
        formData.append('policy_source_name', form.policySourceName)
      }

      const response = await registerCompany(formData)
      
      // Store authentication data
      if (response.access_token) {
        localStorage.setItem('access_token', response.access_token)
      }
      if (response.company_id) {
        localStorage.setItem('company_id', response.company_id)
      }
      localStorage.setItem('user_role', 'admin')
      localStorage.setItem('actor_type', 'company_admin')
      if (response.company_id) {
        localStorage.setItem('user', JSON.stringify({
          id: response.company_id,
          company_name: response.company_name,
          admin_email: response.admin_email,
          imported_workers: response.imported_workers,
          imported_records: response.imported_records,
          ingested_policy_files: response.ingested_policy_files
        }))
      }
      
      // Show success message with import details
      alert(
        `${t('auth.registrationSuccess')}\n\n` +
        `${t('auth.companyId')}: ${response.company_id}\n` +
        `${t('auth.importedWorkers')}: ${response.imported_workers}\n` +
        `${t('auth.importedRecords')}: ${JSON.stringify(response.imported_records)}\n` +
        `${t('auth.ingestedPolicies')}: ${response.ingested_policy_files}\n\n` +
        `${t('auth.nextSteps')}\n${response.next_steps.join('\n')}`
      )
      
      navigate('/company/dashboard')
    } catch (err) {
      const errorMessage = err?.detail || err?.message || t('auth.registrationError')
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page" style={{ alignItems: 'flex-start', paddingTop: '40px', paddingBottom: '40px' }}>
      <div className="auth-bg-glow" />
      <div className="auth-card" style={{ maxWidth: '600px' }}>
        <div className="auth-logo">
          <span className="logo-icon">⬡</span>
          <span className="logo-text">Nexus<span className="logo-accent">AI</span></span>
        </div>
        <h1 className="auth-title">{t('auth.registerCompanyTitle')}</h1>
        <p className="auth-sub">{t('auth.registerCompanySub')}</p>
        
        {error && (
          <div className="error-message" style={{ 
            backgroundColor: '#fee', 
            color: '#c33', 
            padding: '10px', 
            borderRadius: '6px', 
            marginBottom: '16px', 
            fontSize: '14px' 
          }}>
            {error}
          </div>
        )}
        
        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="input-group">
            <label>{t('auth.companyName')}</label>
            <input 
              type="text" 
              placeholder="Djezzy" 
              value={form.companyName} 
              onChange={e => setForm({ ...form, companyName: e.target.value })} 
              required 
              disabled={loading}
            />
          </div>
          
          <div className="input-group">
            <label>{t('auth.businessEmail')}</label>
            <input 
              type="email" 
              placeholder="support@company.dz" 
              value={form.adminEmail} 
              onChange={e => setForm({ ...form, adminEmail: e.target.value })} 
              required 
              disabled={loading}
            />
          </div>
          
          <div className="input-group">
            <label>{t('common.password')}</label>
            <input 
              type="password" 
              placeholder="••••••••" 
              value={form.password} 
              onChange={e => setForm({ ...form, password: e.target.value })} 
              required 
              disabled={loading}
            />
          </div>

          <div className="input-group">
            <label>{t('auth.workersCSV')} <span style={{ color: 'red' }}>*</span></label>
            <input 
              type="file" 
              accept=".csv" 
              onChange={e => handleFileChange('workersFile', e.target.files[0])} 
              required 
              disabled={loading}
            />
            <small style={{ color: 'var(--text3)', fontSize: '12px' }}>
              {t('auth.workersCSVDesc')}
            </small>
          </div>

          <div className="input-group">
            <label>{t('auth.companyDataCSV')} <span style={{ color: 'var(--text3)' }}>({t('common.optional')})</span></label>
            <input 
              type="file" 
              accept=".csv" 
              onChange={e => handleFileChange('companyDataFile', e.target.files[0])} 
              disabled={loading}
            />
            <small style={{ color: 'var(--text3)', fontSize: '12px' }}>
              {t('auth.companyDataCSVDesc')}
            </small>
          </div>

          <div className="input-group">
            <label>{t('auth.policyPDFs')} <span style={{ color: 'var(--text3)' }}>({t('common.optional')})</span></label>
            <input 
              type="file" 
              accept=".pdf" 
              multiple 
              onChange={e => handlePolicyFilesChange(e.target.files)} 
              disabled={loading}
            />
            <small style={{ color: 'var(--text3)', fontSize: '12px' }}>
              {t('auth.policyPDFsDesc')}
            </small>
          </div>

          {form.policyFiles.length > 0 && (
            <div className="input-group">
              <label>{t('auth.policyDepartment')}</label>
              <select 
                value={form.policyDepartment} 
                onChange={e => setForm({ ...form, policyDepartment: e.target.value })}
                disabled={loading}
              >
                <option value="General">General</option>
                <option value="HR">HR</option>
                <option value="Finance">Finance</option>
                <option value="Operations">Operations</option>
                <option value="IT">IT</option>
                <option value="Legal">Legal</option>
                <option value="Sales">Sales</option>
                <option value="Customer_Support">Customer Support</option>
              </select>
            </div>
          )}

          <button 
            type="submit" 
            className="btn btn-primary btn-full" 
            disabled={loading}
          >
            {loading ? t('auth.registering') : t('auth.registerCompanyBtn')}
          </button>
        </form>
        <p className="auth-bottom" style={{ marginTop: '20px' }}>
          {t('auth.alreadyRegistered')} <Link to="/company/login">{t('common.signIn')}</Link>
        </p>
      </div>
    </div>
  )
}
