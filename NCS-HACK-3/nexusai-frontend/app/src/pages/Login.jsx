import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLanguage } from '../context/LanguageContext'
import { externalUserLogin, workerLogin } from '../services/api'
import '../styles/Auth.css'

export default function Login() {
  const [tab, setTab] = useState('login')
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', companyId: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { t } = useLanguage()

  const handleExternalLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await externalUserLogin(form.email, form.password)
      
      // Store authentication data
      if (response.access_token) {
        localStorage.setItem('access_token', response.access_token)
      }
      if (response.user_role) {
        localStorage.setItem('user_role', response.user_role)
      }
      if (response.actor_type) {
        localStorage.setItem('actor_type', response.actor_type)
      }
      if (response.user) {
        localStorage.setItem('user', JSON.stringify(response.user))
        // Store external user ID for ticket tracking
        if (response.user.id) {
          localStorage.setItem('external_user_id', response.user.id)
        }
      }
      
      navigate('/dashboard')
    } catch (err) {
      const errorMessage = err?.detail || err?.message || t('auth.loginError')
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleWorkerLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await workerLogin(form.companyId, form.email, form.password)
      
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
      
      navigate('/dashboard')
    } catch (err) {
      const errorMessage = err?.detail || err?.message || t('auth.loginError')
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e) => {
    if (tab === 'worker') {
      handleWorkerLogin(e)
    } else {
      handleExternalLogin(e)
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

        <div className="auth-tabs">
          <button className={`auth-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>{t('auth.externalUser')}</button>
          <button className={`auth-tab ${tab === 'worker' ? 'active' : ''}`} onClick={() => setTab('worker')}>{t('auth.worker')}</button>
        </div>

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

        {tab === 'login' ? (
          <>
            <h1 className="auth-title">{t('auth.welcomeBack')}</h1>
            <p className="auth-sub">{t('auth.externalUserSignInSub')}</p>
            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="input-group">
                <label>{t('common.email')}</label>
                <input 
                  type="email" 
                  placeholder="you@example.com" 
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
                {loading ? t('auth.signingIn') : t('auth.signInBtn')}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="auth-title">{t('auth.workerSignIn')}</h1>
            <p className="auth-sub">{t('auth.workerSignInSub')}</p>
            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="input-group">
                <label>{t('auth.companyId')}</label>
                <input 
                  type="text" 
                  placeholder="company-uuid" 
                  value={form.companyId} 
                  onChange={e => setForm({ ...form, companyId: e.target.value })} 
                  required 
                  disabled={loading}
                />
              </div>
              <div className="input-group">
                <label>{t('common.email')}</label>
                <input 
                  type="email" 
                  placeholder="worker@company.dz" 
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
                {loading ? t('auth.signingIn') : t('auth.signInBtn')}
              </button>
            </form>
          </>
        )}
        <p className="auth-bottom" style={{ marginTop: '20px' }}>
          {t('auth.companyQuestion')} <Link to="/company/login">{t('auth.companyLoginLink')}</Link>
        </p>
      </div>
    </div>
  )
}
