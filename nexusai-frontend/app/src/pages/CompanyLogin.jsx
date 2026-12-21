import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useLanguage } from '../context/LanguageContext'
import { companyLogin } from '../services/api'
import '../styles/Auth.css'

export default function CompanyLogin() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { t } = useLanguage()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await companyLogin(form.email, form.password)
      
      // Store authentication data
      if (response.access_token) {
        localStorage.setItem('access_token', response.access_token)
      }
      if (response.company_id) {
        localStorage.setItem('company_id', response.company_id)
      }
      if (response.user_role) {
        localStorage.setItem('user_role', response.user_role)
      }
      if (response.actor_type) {
        localStorage.setItem('actor_type', response.actor_type)
      }
      if (response.user) {
        localStorage.setItem('user', JSON.stringify(response.user))
      }
      
      navigate('/company/dashboard')
    } catch (err) {
      const errorMessage = err?.detail || err?.message || t('auth.loginError')
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-bg-glow" />
      <div className="auth-card">
        <div className="auth-logo">
          <span className="logo-icon">⬡</span>
          <span className="logo-text">Nexus<span className="logo-accent">AI</span></span>
        </div>
        <h1 className="auth-title">{t('auth.companyPortal')}</h1>
        <p className="auth-sub">{t('auth.companySignInSub')}</p>
        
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
            <label>{t('auth.businessEmail')}</label>
            <input 
              type="email" 
              placeholder="support@company.dz" 
              value={form.email} 
              onChange={e => setForm({ ...form, email: e.target.value })} 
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
          <button 
            type="submit" 
            className="btn btn-primary btn-full" 
            disabled={loading}
          >
            {loading ? t('auth.signingIn') : t('auth.accessDashboard')}
          </button>
        </form>
        <p className="auth-bottom" style={{ marginTop: '20px' }}>
          {t('auth.noCompanyAccount')} <Link to="/company/register">{t('auth.registerHere')}</Link>
        </p>
        <p className="auth-bottom" style={{ marginTop: '8px' }}>
          {t('auth.userQuestion')} <Link to="/login">{t('auth.signInHere')}</Link>
        </p>
      </div>
    </div>
  )
}
