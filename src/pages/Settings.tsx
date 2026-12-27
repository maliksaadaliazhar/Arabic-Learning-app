import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Moon, RefreshCw, RotateCcw, Sparkles, Sun, Upload, Volume2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useRef, useState, type ReactNode } from 'react'
import { getSettings, saveSettings, type Settings } from '../db'
import { useSettings } from '../hooks'
import { exportBackup, resetEverything, restoreBackup } from '../lib/backup'
import { promptInstall, isStandalone, useCanInstall } from '../lib/install'
import { applyUpdate, checkForUpdates, useIsUpdating, useUpdatePending } from '../lib/pwa'
import { hasVoice, speak } from '../lib/speech'
import { getLanguageMeta, LANGUAGE_LIST } from '../lib/language'
import { resolveDark } from '../lib/theme'
import { Chip, PageHeader } from '../components/ui'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card mb-4 p-4">
      <h2 className="mb-3 text-xs font-black uppercase tracking-wider text-muted">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

function NameField() {
  const saved = useLiveQuery(() => getSettings().then((s) => s.name), [])
  if (saved === undefined) return null
  return (
    <input
      className="input"
      placeholder="Your name (optional)"
      maxLength={30}
      defaultValue={saved}
      onBlur={(e) => e.target.value.trim() !== saved && saveSettings({ name: e.target.value.trim() })}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <div className="font-black">{label}</div>
      {hint && <div className="text-sm text-muted">{hint}</div>}
      <div className="mt-2">{children}</div>
    </div>
  )
}

function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <div className="flex-1">
        <div className="font-black">{label}</div>
        {hint && <div className="text-sm text-muted">{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${value ? 'bg-brand' : 'bg-line'}`}
      >
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${value ? 'left-7' : 'left-1'}`} />
      </button>
    </label>
  )
}

function Choice<T extends string | number>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <Chip key={String(v)} active={v === value} onClick={() => onChange(v)}>
          {label}
        </Chip>
      ))}
    </div>
  )
}

export default function SettingsPage() {
  const s = useSettings()
  const set = (patch: Partial<Omit<Settings, 'id'>>) => saveSettings(patch)
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [updateNote, setUpdateNote] = useState('')
  const canInstall = useCanInstall()
  const updatePending = useUpdatePending()
  const updating = useIsUpdating()
  const navigate = useNavigate()
  const isDark = resolveDark(s.theme)
  const langMeta = getLanguageMeta(s.language)

  return (
    <div>
      <PageHeader title="Settings" back />
      <div className="px-4 pb-4">
        {msg && <div className="mb-4 rounded-xl bg-brand-light p-3 font-bold text-brand-dark dark:bg-brand/20 dark:text-brand">{msg}</div>}

        <Section title="You">
          <Row label="Name" hint="Used to greet you on the Home screen.">
            <NameField />
          </Row>
        </Section>

        <Section title="Appearance">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="font-black">Theme</div>
              <div className="text-sm text-muted">Currently using {isDark ? 'dark' : 'light'} mode.</div>
            </div>
            <button
              type="button"
              onClick={() => set({ theme: isDark ? 'light' : 'dark' })}
              className="btn btn-ghost !px-4 !py-2.5 !text-sm"
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
              {isDark ? 'Light mode' : 'Dark mode'}
            </button>
          </div>
        </Section>

        <Section title="Learning">
          <Row label="Language" hint="Each language keeps its own words and notes.">
            <Choice
              value={s.language}
              options={LANGUAGE_LIST.map((l) => [l.code, `${l.name} · ${l.nativeName}`] as [typeof s.language, string])}
              onChange={(v) => set({ language: v })}
            />
          </Row>
          <Row label="Daily goal" hint="Reviews per day to keep your streak.">
            <Choice
              value={s.dailyGoal}
              options={[
                [10, '10 · Casual'],
                [20, '20 · Regular'],
                [30, '30 · Serious'],
                [50, '50 · Intense'],
              ]}
              onChange={(v) => set({ dailyGoal: v })}
            />
          </Row>
          <Row label="New words per day" hint="How many never-reviewed words to introduce daily.">
            <Choice
              value={s.newPerDay}
              options={[
                [5, '5'],
                [10, '10'],
                [15, '15'],
                [25, '25'],
                [50, '50'],
              ]}
              onChange={(v) => set({ newPerDay: v })}
            />
          </Row>
          <Row label="Review style">
            <Choice
              value={s.reviewStyle}
              options={[
                ['mixed', 'Mixed'],
                ['flip', 'Flip cards'],
                ['mcq', 'Multiple choice'],
              ]}
              onChange={(v) => set({ reviewStyle: v })}
            />
          </Row>
        </Section>

        <Section title="Display & sound">
          {langMeta.hasHarakat && (
            <Toggle label="Show harakat" hint="Vowel marks on Arabic words." value={s.showHarakat} onChange={(v) => set({ showHarakat: v })} />
          )}
          <Toggle
            label="Transliteration on card front"
            hint="Show the Latin spelling before you flip."
            value={s.showTransliteration}
            onChange={(v) => set({ showTransliteration: v })}
          />
          <Toggle label="Auto-play pronunciation" value={s.autoSpeak} onChange={(v) => set({ autoSpeak: v })} />
          <Toggle label="Sound effects" value={s.soundEffects} onChange={(v) => set({ soundEffects: v })} />
          <Row label="Speech speed">
            <div className="flex items-center gap-2">
              <Choice
                value={s.speechRate}
                options={[
                  [0.6, 'Slow'],
                  [0.85, 'Normal'],
                  [1, 'Fast'],
                ]}
                onChange={(v) => set({ speechRate: v })}
              />
              <button
                className="btn btn-sky ml-auto !rounded-xl !p-2"
                onClick={() => speak(s.language === 'ps' ? 'سلام، تاسو څنګه یاست؟' : 'مَرْحَبًا، كَيْفَ حَالُكَ؟', s.speechRate, s.language)}
                aria-label="Test voice"
              >
                <Volume2 size={20} />
              </button>
            </div>
            {!hasVoice(s.language) && (
              <p className="mt-2 text-sm text-coral-dark dark:text-coral">
                No {langMeta.name} voice found. On Android: Settings → System → Languages → Text-to-speech → Google → install {langMeta.name}.
              </p>
            )}
          </Row>
        </Section>

        <Section title="Your data">
          <p className="text-sm text-muted">Everything is stored only on this phone. Back up now and then so you never lose your progress.</p>
          <button
            className="btn btn-brand w-full"
            onClick={async () => {
              await exportBackup()
              setMsg('Backup created ✓')
            }}
          >
            <Download size={20} /> Export backup
          </button>
          <button className="btn btn-ghost w-full" onClick={() => fileRef.current?.click()}>
            <Upload size={20} /> Restore backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              if (!confirm('Restoring replaces ALL current words and progress with the backup. Continue?')) return
              try {
                const r = await restoreBackup(await f.text())
                setMsg(`Restored ${r.words} words ✓`)
              } catch (err) {
                alert((err as Error).message)
              }
            }}
          />
          <button
            className="btn btn-ghost w-full !text-coral"
            onClick={async () => {
              if (!confirm('Delete ALL words, progress and streaks? This can’t be undone.')) return
              if (prompt('Type DELETE to confirm') !== 'DELETE') return
              await resetEverything()
              setMsg('All data deleted.')
            }}
          >
            <RotateCcw size={20} /> Reset everything
          </button>
        </Section>

        <Section title="App">
          {isStandalone() ? (
            <p className="text-sm font-bold text-brand">✓ Installed on your home screen</p>
          ) : canInstall ? (
            <button className="btn btn-sky w-full" onClick={promptInstall}>
              Install app
            </button>
          ) : (
            <p className="text-sm text-muted">To install: open the Chrome menu (⋮) → “Add to Home screen” / “Install app”.</p>
          )}
          {updatePending ? (
            <button type="button" className="btn btn-brand w-full" disabled={updating} onClick={applyUpdate}>
              <RefreshCw size={20} className={updating ? 'animate-spin' : ''} />
              {updating ? 'Updating…' : 'Update available — tap to update'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-ghost w-full"
              disabled={checkingUpdate}
              onClick={async () => {
                setCheckingUpdate(true)
                setUpdateNote('')
                try {
                  const res = await checkForUpdates()
                  if (res === 'offline') setUpdateNote('You’re offline — connect to the internet to check for updates.')
                  else if (res === 'available') setUpdateNote('Update ready! Tap the button above to install it.')
                  else if (res === 'up-to-date') setUpdateNote('You’re already on the latest version ✓')
                  else setUpdateNote('Updates are handled automatically by your browser.')
                } finally {
                  setCheckingUpdate(false)
                }
              }}
            >
              <RefreshCw size={20} className={checkingUpdate ? 'animate-spin' : ''} />
              {checkingUpdate ? 'Checking…' : 'Check for updates'}
            </button>
          )}
          {updateNote && <p className="text-sm font-bold text-muted">{updateNote}</p>}
          <button className="btn btn-ghost w-full" onClick={() => navigate('/welcome')}>
            <Sparkles size={20} /> Replay welcome tour
          </button>
          <p className="text-sm text-muted">Kalimat · كَلِمَات · “words”. Reviews are scheduled with FSRS spaced repetition.</p>
        </Section>
      </div>
    </div>
  )
}
