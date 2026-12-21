import { useTheme } from '../context/ThemeContext'
import { useLanguage } from '../context/LanguageContext'
import '../styles/SettingsBar.css'

export default function SettingsBar({ inline = false }) {
  const { theme, toggleTheme } = useTheme()
  const { lang, setLang, t } = useLanguage()

  return (
    <div className={`settings-bar ${inline ? 'settings-bar--inline' : ''}`} role="toolbar" aria-label="App settings">
      <div className="settings-group">
        <span className="settings-label">{t('settings.language')}</span>
        <div className="settings-toggle" role="group">
          <button
            type="button"
            className={`settings-option ${lang === 'en' ? 'active' : ''}`}
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
          >
            EN
          </button>
          <button
            type="button"
            className={`settings-option ${lang === 'ar' ? 'active' : ''}`}
            onClick={() => setLang('ar')}
            aria-pressed={lang === 'ar'}
          >
            ع
          </button>
        </div>
      </div>

      <div className="settings-divider" />

      <div className="settings-group">
        <span className="settings-label">{t('settings.theme')}</span>
        <button
          type="button"
          className="theme-switch"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? t('settings.light') : t('settings.dark')}
          title={theme === 'dark' ? t('settings.light') : t('settings.dark')}
        >
          <span className={`theme-switch-track ${theme === 'light' ? 'light' : ''}`}>
            <span className="theme-switch-thumb">
              {theme === 'dark' ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              )}
            </span>
          </span>
        </button>
      </div>
    </div>
  )
}
