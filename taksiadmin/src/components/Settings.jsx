import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
    SlidersHorizontal,
    Tag,
    Percent,
    Users,
    Bell,
    Plug,
    Shield,
    Check,
    Palette,
    Type,
} from 'lucide-react'
import { THEMES, getSavedTheme, applyTheme, saveTheme } from '../theme'
import { FONTS, getSavedFont, applyFont } from '../fonts'
import '../styles/Settings.css'

const TABS = [
    { key: 'general', icon: SlidersHorizontal },
    { key: 'tariffs', icon: Tag },
    { key: 'commission', icon: Percent },
    { key: 'staff', icon: Users },
    { key: 'notifications', icon: Bell },
    { key: 'integrations', icon: Plug },
    { key: 'security', icon: Shield },
    { key: 'appearance', icon: Palette },
    { key: 'fonts', icon: Type },
]

const THEME_GROUPS = ['default', 'men', 'women']

const Settings = () => {
    const { t } = useTranslation()

    const [tab, setTab] = useState('appearance')
    const [theme, setTheme] = useState(getSavedTheme)
    const [themeNotice, setThemeNotice] = useState('')
    const [font, setFont] = useState(getSavedFont)

    const chooseTheme = (id) => {
        setTheme(id)
        setThemeNotice('')
    }

    useEffect(() => {
        if (tab !== 'appearance') return
        applyTheme(theme)
        return () => applyTheme(getSavedTheme())
    }, [tab, theme])

    const cancelTheme = () => {
        setTheme(getSavedTheme())
        applyTheme(getSavedTheme())
        setThemeNotice('')
    }

    const commitTheme = () => {
        try {
            saveTheme(theme)
            setThemeNotice('saved')
        } catch {
            setThemeNotice('saveError')
        }
    }

    /* ---------- BO'LIMLAR ---------- */

    const renderPending = (title) => (
        <div className="set-card">
            <h3 className="set-card__title">{title}</h3>
            <p className="set-card__sub">{t('common.apiPending')}</p>
        </div>
    )

    const renderTariffs = () => (
        <div className="set-card">
            <h3 className="set-card__title">{t('settings.tariffs.title')}</h3>
            <p className="set-card__sub">{t('common.apiPending')}</p>
            <p className="set-card__sub">
                <Link to="/tariffs">{t('navbar.titles.tariffs')}</Link>
            </p>
        </div>
    )

    const renderStaff = () => (
        <div className="set-card">
            <h3 className="set-card__title">{t('settings.staff.title')}</h3>
            <p className="set-card__sub">{t('settings.staff.hint')}</p>
            <p className="set-card__sub">
                <Link to="/staff">{t('navbar.titles.staff')}</Link>
            </p>
        </div>
    )
    const renderCommission = () => renderPending(t('settings.commission.title'))
    const renderNotifications = () => renderPending(t('settings.notifications.title'))

    const renderSecurity = () => renderPending(t('settings.security.title'))
    const renderIntegrations = () => renderPending(t('settings.tabs.integrations'))

    const renderAppearance = () => (
        <div className="set-card">
            <h3 className="set-card__title">{t('settings.theme.title')}</h3>
            <p className="set-card__sub">{t('settings.theme.subtitle')}</p>
            <div className="set-theme-groups">
            {THEME_GROUPS.map((group) => {
                const list = THEMES.filter((th) => th.group === group)
                if (list.length === 0) return null
                return (
                    <div className="set-theme-group" key={group}>
                       
                        <div className="set-themes">
                            {list.map((th) => (
                                <button
                                    key={th.id}
                                    type="button"
                                    className={`set-theme ${theme === th.id ? 'set-theme--active' : ''}`}
                                    onClick={() => chooseTheme(th.id)}
                                >
                                    <span className="set-theme__swatch">
                                        {th.colors.map((c) => (
                                            <i key={c} style={{ background: c }} />
                                        ))}
                                    </span>
                                    <span className="set-theme__name">{t(`settings.theme.names.${th.id}`)}</span>
                                    {theme === th.id && (
                                        <span className="set-theme__check"><Check size={14} /></span>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                )
            })}
            </div>
        </div>
    )

    const renderFonts = () => (
        <div className="set-card">
            <h3 className="set-card__title">{t('settings.fonts.title')}</h3>
            <p className="set-card__sub">{t('settings.fonts.subtitle')}</p>
            <div className="set-fonts" role="group" aria-label={t('settings.fonts.title')}>
                {FONTS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={`set-font ${font === item.id ? 'set-font--active' : ''}`}
                        style={{ fontFamily: '"' + item.family + '", ' + item.fallback }}
                        aria-pressed={font === item.id}
                        onClick={() => { setFont(item.id); applyFont(item.id) }}
                    >
                        <span className="set-font__head">
                            <span className="set-font__name">{item.name}</span>
                            {font === item.id && <span className="set-font__check"><Check size={16} /></span>}
                        </span>
                        <span className="set-font__specimen" aria-hidden="true">Aa</span>
                        <span className="set-font__sample">{t('settings.fonts.sample')}</span>
                        <span className="set-font__numbers">0123456789 · 24,000 UZS</span>
                        <span className="set-font__description">{t(`settings.fonts.descriptions.${item.id}`)}</span>
                    </button>
                ))}
            </div>
            <p className="set-fonts__hint" role="status">{t('settings.fonts.saved')}</p>
        </div>
    )

    const renderContent = () => {
        switch (tab) {
            case 'general':
                return renderPending(t('settings.general.title'))
            case 'tariffs':
                return renderTariffs()
            case 'commission':
                return renderCommission()
            case 'staff':
                return renderStaff()
            case 'notifications':
                return renderNotifications()
            case 'integrations':
                return renderIntegrations()
            case 'security':
                return renderSecurity()
            case 'appearance':
                return renderAppearance()
            case 'fonts':
                return renderFonts()
            default:
                return null
        }
    }

    return (
        <div className="set-page">
            <div className="set-layout">

                {/* CHAP MENYU */}
                <nav className="set-tabs">
                    {TABS.map(({ key, icon: Icon }) => (
                        <button
                            key={key}
                            className={`set-tab ${tab === key ? 'set-tab--active' : ''}`}
                            onClick={() => { cancelTheme(); setTab(key) }}
                        >
                            <Icon size={16} />
                            {t(`settings.tabs.${key}`)}
                        </button>
                    ))}
                </nav>

                {/* O'NG TOMON */}
                <div className="set-content">
                    {renderContent()}

                    {tab === 'appearance' && themeNotice && <p className="set-theme-notice" role={themeNotice === 'saveError' ? 'alert' : 'status'}>{t(`settings.theme.${themeNotice}`)}</p>}
                    {tab !== 'fonts' && <div className="set-footer">
                        <button className="set-btn" onClick={tab === 'appearance' ? cancelTheme : undefined}>{t('settings.footer.cancel')}</button>
                        <button className="set-btn set-btn--save" onClick={tab === 'appearance' ? commitTheme : undefined}>
                            <Check size={16} />
                            {t('settings.footer.save')}
                        </button>
                    </div>}
                </div>

            </div>
        </div>
    )
}

export default Settings
