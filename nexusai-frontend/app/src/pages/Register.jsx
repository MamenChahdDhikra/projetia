import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLanguage } from '../context/LanguageContext'
import { registerExternalUser } from '../services/api'
import '../styles/Auth.css'

export default function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ 
    fullName: '', 
    email: '', 
    password: ''
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { t } = useLanguage()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await registerExternalUser(form.email, form.password, form.fullName)
      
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
      const errorMessage = err?.detail || err?.message || t('auth.registrationError')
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
        <h1 className="auth-title">{t('auth.createAccountTitle')}</h1>
        <p className="auth-sub">{t('auth.createAccountSub')}</p>
        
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
            <label>{t('common.fullName')}</label>
            <input 
              type="text" 
              placeholder="Ahmed Benali" 
              value={form.fullName} 
              onChange={e => setForm({ ...form, fullName: e.target.value })} 
              required 
              disabled={loading}
            />
          </div>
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
            {loading ? t('auth.registering') : t('auth.createAccountBtn')}
          </button>
        </form>
        <p className="auth-bottom" style={{ marginTop: '20px' }}>
          {t('auth.alreadyHaveAccount')} <Link to="/login">{t('common.signIn')}</Link>
        </p>
        <p className="auth-bottom" style={{ marginTop: '8px' }}>
          {t('auth.companyQuestion')} <Link to="/company/login">{t('auth.companyLoginLink')}</Link>
        </p>
      </div>
    </div>
  )
}
