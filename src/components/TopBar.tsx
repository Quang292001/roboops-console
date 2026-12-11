import { useState } from 'react'
import { useFleetStore, type Source } from '../store/fleetStore.ts'
import { useLang, useT } from '../i18n/useT.ts'

export function TopBar() {
  const t = useT()
  const { lang, setLang } = useLang()
  const connection = useFleetStore((s) => s.connection)
  const detail = useFleetStore((s) => s.connectionDetail)
  const rate = useFleetStore((s) => s.messagesPerSec)
  const source = useFleetStore((s) => s.source)
  const mqttUrl = useFleetStore((s) => s.mqttUrl)
  const setSource = useFleetStore((s) => s.setSource)
  const setMqttUrl = useFleetStore((s) => s.setMqttUrl)
  const [draftUrl, setDraftUrl] = useState(mqttUrl)

  return (
    <header className="topbar">
      <div className="brand">
        <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
          <rect x="4" y="9" width="24" height="16" rx="4" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="12" cy="17" r="2.5" fill="currentColor" />
          <circle cx="20" cy="17" r="2.5" fill="currentColor" />
          <path d="M16 9V4" stroke="currentColor" strokeWidth="2.5" />
        </svg>
        <span>
          RoboOps <b>Console</b>
        </span>
      </div>

      <div className="topbar-controls">
        <div className={`conn conn-${connection}`} title={detail}>
          <i aria-hidden />
          {t(`conn.${connection}`)}
          {connection === 'connected' && (
            <span className="mono dim">
              {rate} {t('kpi.rate')}
            </span>
          )}
        </div>

        <select aria-label="data source" value={source} onChange={(e) => setSource(e.target.value as Source)}>
          <option value="mock">{t('source.mock')}</option>
          <option value="mqtt">{t('source.mqtt')}</option>
        </select>

        {source === 'mqtt' && (
          <form
            className="url-form"
            onSubmit={(e) => {
              e.preventDefault()
              setMqttUrl(draftUrl.trim())
            }}
          >
            <input aria-label={t('settings.url')} value={draftUrl} onChange={(e) => setDraftUrl(e.target.value)} className="mono" />
            <button type="submit">{t('settings.apply')}</button>
          </form>
        )}

        <button className="ghost" onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')} aria-label="language">
          {lang === 'vi' ? 'EN' : 'VI'}
        </button>
      </div>
    </header>
  )
}
