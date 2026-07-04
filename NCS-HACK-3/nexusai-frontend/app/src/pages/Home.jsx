import { Link } from 'react-router-dom'
import { useLanguage } from '../context/LanguageContext'
import '../styles/Home.css'

const companyKeys = ['djezzy', 'poste', 'sonelgaz', 'mobilis', 'ooredoo', 'airAlgerie']

export default function Home() {
  const { t } = useLanguage()

  const features = [
    { icon: '🤖', title: t('home.feature1Title'), desc: t('home.feature1Desc') },
    { icon: '⚡', title: t('home.feature2Title'), desc: t('home.feature2Desc') },
    { icon: '🏢', title: t('home.feature3Title'), desc: t('home.feature3Desc') },
    { icon: '📊', title: t('home.feature4Title'), desc: t('home.feature4Desc') },
  ]

  return (
    <div className="home">
      <nav className="home-nav">
        <div className="home-nav-inner">
          <div className="logo">
            <span className="logo-icon">⬡</span>
            <span className="logo-text">Nexus<span className="logo-accent">AI</span></span>
          </div>
          <div className="nav-actions">
            <Link to="/login" className="btn btn-ghost">{t('common.signIn')}</Link>
            <Link to="/register" className="btn btn-primary">{t('common.getStarted')}</Link>
          </div>
        </div>
      </nav>

      <section className="hero-section">
        <div className="hero-glow" />
        <div className="hero-content">
          <div className="hero-badge">{t('home.badge')}</div>
          <h1 className="hero-title">
            {t('home.title1')}<br />
            <span className="hero-gradient">{t('home.title2')}</span>
          </h1>
          <p className="hero-sub">{t('home.subtitle')}</p>
          <div className="hero-ctas">
            <Link to="/register" className="btn btn-primary btn-lg">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
              {t('common.createAccount')}
            </Link>
            <Link to="/company/register" className="btn btn-outline btn-lg">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>
              {t('common.registerCompany')}
            </Link>
          </div>
        </div>

        <div className="hero-preview">
          <div className="preview-card">
            <div className="preview-header">
              <span className="preview-dot red" /><span className="preview-dot yellow" /><span className="preview-dot green" />
              <span className="preview-title">{t('home.previewTitle')}</span>
            </div>
            <div className="preview-body">
              <div className="preview-row">
                <span className="preview-label">{t('common.company')}</span>
                <span className="preview-val">{t('companies.djezzy')}</span>
              </div>
              <div className="preview-row">
                <span className="preview-label">{t('common.subject')}</span>
                <span className="preview-val">{t('home.previewSubject')}</span>
              </div>
              <div className="preview-row">
                <span className="preview-label">{t('common.status')}</span>
                <span className="badge badge-progress">{t('common.inProgress')}</span>
              </div>
              <div className="preview-ai">
                <span className="ai-label">🤖 {t('home.aiAnalysis')}</span>
                <p>{t('home.previewAi')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="companies-section">
        <p className="companies-label">{t('home.companiesLabel')}</p>
        <div className="companies-scroll">
          {companyKeys.map(key => (
            <div key={key} className="company-chip">{t(`companies.${key}`)}</div>
          ))}
        </div>
      </section>

      <section className="features-section">
        <h2 className="section-title">{t('home.featuresTitle')}</h2>
        <div className="features-grid">
          {features.map(f => (
            <div key={f.title} className="feature-card">
              <span className="feature-icon">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="cta-section">
        <div className="cta-card">
          <h2>{t('home.ctaTitle')}</h2>
          <p>{t('home.ctaSub')}</p>
          <div className="cta-actions">
            <Link to="/register" className="btn btn-primary btn-lg">{t('home.ctaAccount')}</Link>
            <Link to="/company/login" className="btn btn-outline btn-lg">{t('home.ctaCompanyLogin')}</Link>
          </div>
        </div>
      </section>

      <footer className="home-footer">
        <span>{t('home.footer')}</span>
      </footer>
    </div>
  )
}
