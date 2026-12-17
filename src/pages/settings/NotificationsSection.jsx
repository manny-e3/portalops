import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, AlertCircle, Save, Send, Trash2 } from 'lucide-react'
import { Alert, Button, Field, Loading, Panel, Toggle, inputClass, cx } from '../../components/app/ui'
import { api } from '../../services/api'
import { useToast } from '../../context/ToastContext'

const CHANNELS = {
  SLACK: {
    name: 'Slack',
    badge: '#',
    color: 'bg-[#4A154B]',
    help: 'Create an Incoming Webhook in your Slack app and pick the channel there.',
    placeholder: 'https://hooks.slack.com/services/…',
  },
  TEAMS: {
    name: 'Microsoft Teams',
    badge: 'T',
    color: 'bg-[#5059C9]',
    help: 'In the channel, add the "Post to a channel when a webhook request is received" workflow and paste its URL.',
    placeholder: 'https://….logic.azure.com/workflows/…',
  },
  DISCORD: {
    name: 'Discord',
    badge: 'D',
    color: 'bg-[#5865F2]',
    help: 'Channel settings → Integrations → Webhooks → New Webhook → Copy URL.',
    placeholder: 'https://discord.com/api/webhooks/…',
  },
}

const EVENTS = [
  { key: 'onStart', label: 'Deploy started' },
  { key: 'onSuccess', label: 'Deploy succeeded' },
  { key: 'onFailure', label: 'Deploy failed' },
]

function errorText(err) {
  const field = err.details?.fields?.[0]
  return field ? `Webhook URL ${field.message}` : err.message
}

function ChannelCard({ channel, onSaved }) {
  const { addToast } = useToast()
  const meta = CHANNELS[channel.kind]
  const [url, setUrl] = useState('')
  const [draft, setDraft] = useState({
    enabled: channel.configured ? channel.enabled : true,
    onStart: channel.onStart,
    onSuccess: channel.onSuccess,
    onFailure: channel.onFailure,
  })
  const [busy, setBusy] = useState(null) // 'save' | 'test' | 'remove'
  const [error, setError] = useState(null)

  const dirty =
    url.trim() !== '' ||
    (channel.configured &&
      ['enabled', 'onStart', 'onSuccess', 'onFailure'].some((k) => draft[k] !== channel[k]))

  const save = async () => {
    setBusy('save')
    setError(null)
    try {
      await api(`/notifications/channels/${channel.kind.toLowerCase()}`, {
        method: 'PUT',
        body: { ...draft, ...(url.trim() && { webhookUrl: url.trim() }) },
      })
      setUrl('')
      addToast({ title: `${meta.name} saved`, type: 'success' })
      onSaved()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(null)
    }
  }

  const test = async () => {
    setBusy('test')
    setError(null)
    try {
      const res = await api(`/notifications/channels/${channel.kind.toLowerCase()}/test`, { method: 'POST' })
      if (res.ok) addToast({ title: 'Test message sent', desc: `Check your ${meta.name} channel.`, type: 'success' })
      else setError(`${meta.name} refused the test message: ${res.status}`)
      onSaved()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (!window.confirm(`Remove the ${meta.name} webhook? Alerts to it stop immediately.`)) return
    setBusy('remove')
    try {
      await api(`/notifications/channels/${channel.kind.toLowerCase()}`, { method: 'DELETE' })
      addToast({ title: `${meta.name} removed`, type: 'info' })
      onSaved()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Panel bodyClassName="p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={cx('w-9 h-9 rounded-lg text-white flex items-center justify-center font-bold text-[15px]', meta.color)} aria-hidden="true">
            {meta.badge}
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-app-fg">{meta.name}</h3>
            <p className="text-[13px] text-app-muted">{channel.configured ? (draft.enabled ? 'Sending alerts' : 'Saved, paused') : 'Not set up'}</p>
          </div>
        </div>
        <div className="w-[150px]">
          <Toggle label="Enabled" checked={draft.enabled} onChange={(v) => setDraft((d) => ({ ...d, enabled: v }))} />
        </div>
      </div>

      <Field label="Webhook URL" hint={`${meta.help} The URL is stored encrypted and never shown again in full.`}>
        {(id, describedBy) => (
          <input
            id={id}
            aria-describedby={describedBy}
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={channel.webhookUrlMasked ? `Saved: ${channel.webhookUrlMasked} (paste a new URL to replace it)` : meta.placeholder}
            autoComplete="off"
            className={cx(inputClass, 'font-mono text-[13px]')}
          />
        )}
      </Field>

      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-app-fg">Send a message when</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {EVENTS.map((ev) => (
            <label key={ev.key} className="flex items-center gap-2 text-[13.5px] text-app-fg cursor-pointer">
              <input
                type="checkbox"
                checked={draft[ev.key]}
                onChange={(e) => setDraft((d) => ({ ...d, [ev.key]: e.target.checked }))}
                className="w-4 h-4 accent-[var(--app-accent)]"
              />
              {ev.label}
            </label>
          ))}
        </div>
      </fieldset>

      {channel.lastDeliveryAt && (
        <div className={cx('flex items-center gap-1.5 text-[13px]', channel.lastDeliveryStatus === 'ok' ? 'text-app-ok' : 'text-app-err')}>
          {channel.lastDeliveryStatus === 'ok' ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : <AlertCircle className="w-4 h-4" aria-hidden="true" />}
          <span>
            Last delivery {new Date(channel.lastDeliveryAt).toLocaleString()}: {channel.lastDeliveryStatus === 'ok' ? 'delivered' : channel.lastDeliveryStatus}
          </span>
        </div>
      )}

      {error && <p className="text-[13px] text-app-err">{error}</p>}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {channel.configured && (
          <>
            <Button tone="ghost" icon={Trash2} onClick={remove} disabled={Boolean(busy)} loading={busy === 'remove'} className="mr-auto text-app-err hover:text-app-err">
              Remove
            </Button>
            <Button icon={Send} onClick={test} disabled={Boolean(busy) || dirty} loading={busy === 'test'} title={dirty ? 'Save your changes first' : undefined}>
              Send test message
            </Button>
          </>
        )}
        <Button tone="primary" icon={Save} onClick={save} disabled={Boolean(busy) || !dirty} loading={busy === 'save'}>
          Save
        </Button>
      </div>
    </Panel>
  )
}

// Deploy alerts to Slack, Teams and Discord. Sent by the server, so they work for every deploy,
// including webhook-triggered and CI deploys.
export function NotificationsSection() {
  const [channels, setChannels] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  const load = useCallback(async () => {
    try {
      const res = await api('/notifications/channels')
      setChannels(res.items || [])
      setLoadError(null)
    } catch (err) {
      setLoadError(err.status === 403 ? 'Only workspace admins can manage notifications.' : err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[18px] font-semibold text-app-fg">Notifications</h2>
        <p className="mt-0.5 text-[13.5px] text-app-muted">
          Post deploy results to your team's chat. Email alerts are set per person in their profile.
        </p>
      </div>

      {loading ? (
        <Panel>
          <Loading />
        </Panel>
      ) : loadError ? (
        <Alert tone="info">{loadError}</Alert>
      ) : (
        // The key resets a card's form after it is saved.
        channels.map((c) => <ChannelCard key={`${c.kind}-${c.updatedAt || 'new'}-${c.lastDeliveryAt || ''}`} channel={c} onSaved={load} />)
      )}
    </div>
  )
}
