import { useEffect, useState } from "react"
import { loadTrades } from "./tradeStorage"

type SettingsProps = {
  theme: "dark" | "light"
  onToggleTheme: () => void
}

type UserSettings = {
  displayName: string
  workspaceName: string
  currency: string
  preferredInstruments: string[]
  defaultSession: string
  riskPerTrade: string
  dailyLossLimit: string
  maxTradesPerDay: string
}

const SETTINGS_KEY = "tradding-journal-settings"

const defaultSettings: UserSettings = {
  displayName: "My Trading Desk",
  workspaceName: "Trading Desk",
  currency: "USD",
  preferredInstruments: ["EURUSD", "GBPUSD", "AUDUSD", "USDCAD"],
  defaultSession: "London",
  riskPerTrade: "1",
  dailyLossLimit: "3",
  maxTradesPerDay: "3",
}

const availableInstruments = [
  "EURUSD",
  "GBPUSD",
  "AUDUSD",
  "USDCAD",
  "USDJPY",
  "EURJPY",
  "EURAUD",
  "XAUUSD",
  "US30",
  "NAS100",
  "SPX500",
]

function readSettings(): UserSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY)

    if (!saved) return defaultSettings

    return {
      ...defaultSettings,
      ...JSON.parse(saved),
    }
  } catch {
    return defaultSettings
  }
}

function Settings({
  theme,
  onToggleTheme,
}: SettingsProps) {
  const [settings, setSettings] = useState<UserSettings>(readSettings)
  const [savedMessage, setSavedMessage] = useState("")

  useEffect(() => {
    if (!savedMessage) return

    const timeout = window.setTimeout(() => {
      setSavedMessage("")
    }, 3000)

    return () => window.clearTimeout(timeout)
  }, [savedMessage])

  const updateSetting = <K extends keyof UserSettings>(
    key: K,
    value: UserSettings[K],
  ) => {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }))
  }

  const toggleInstrument = (instrument: string) => {
    setSettings((current) => {
      const selected = current.preferredInstruments.includes(instrument)

      return {
        ...current,
        preferredInstruments: selected
          ? current.preferredInstruments.filter(
              (item) => item !== instrument,
            )
          : [...current.preferredInstruments, instrument],
      }
    })
  }

  const saveSettings = () => {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify(settings),
      )

      setSavedMessage("Your preferences have been saved.")
    } catch {
      setSavedMessage("Unable to save preferences.")
    }
  }

  const resetSettings = () => {
    setSettings(defaultSettings)

    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify(defaultSettings),
      )

      setSavedMessage("Preferences restored to defaults.")
    } catch {
      setSavedMessage("Unable to reset preferences.")
    }
  }

  const exportTrades = () => {
    const trades = loadTrades()

    const file = new Blob(
      [JSON.stringify(trades, null, 2)],
      { type: "application/json" },
    )

    const url = URL.createObjectURL(file)
    const link = document.createElement("a")

    link.href = url
    link.download = `tradding-journal-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`

    document.body.appendChild(link)
    link.click()
    link.remove()

    URL.revokeObjectURL(url)

    setSavedMessage("Your trade records have been exported.")
  }

  return (
    <section className="settings-page">

      <div className="settings-overview">
        <div>
          <span className="settings-overline">WORKSPACE CONTROL</span>
          <h2>Personalize your trading environment.</h2>
          <p>
            Manage your workspace, trading defaults, risk preferences,
            appearance and journal data.
          </p>
        </div>

        <div className="settings-status">
          <span className="settings-status-dot" />
          LOCAL PREFERENCES
        </div>
      </div>

      {savedMessage && (
        <div className="settings-toast">
          <span>✓</span>
          {savedMessage}
        </div>
      )}

      <div className="settings-grid">

        {/* PROFILE */}

        <article className="panel settings-card">
          <div className="settings-card-heading">
            <div className="settings-card-icon">01</div>
            <div>
              <h3>Profile & Workspace</h3>
              <p>Customize your personal trading workspace.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-field">
              <span>DISPLAY NAME</span>
              <input
                value={settings.displayName}
                onChange={(event) =>
                  updateSetting("displayName", event.target.value)
                }
                placeholder="Your display name"
              />
            </label>

            <label className="settings-field">
              <span>WORKSPACE NAME</span>
              <input
                value={settings.workspaceName}
                onChange={(event) =>
                  updateSetting("workspaceName", event.target.value)
                }
                placeholder="Workspace name"
              />
            </label>
          </div>

          <div className="settings-field">
            <span>ACCOUNT CURRENCY</span>
            <select
              value={settings.currency}
              onChange={(event) =>
                updateSetting("currency", event.target.value)
              }
            >
              <option value="USD">USD — US Dollar</option>
              <option value="GHS">GHS — Ghana Cedi</option>
              <option value="GBP">GBP — British Pound</option>
              <option value="EUR">EUR — Euro</option>
            </select>
          </div>
        </article>

        {/* TRADING PREFERENCES */}

        <article className="panel settings-card">
          <div className="settings-card-heading">
            <div className="settings-card-icon">02</div>
            <div>
              <h3>Trading Preferences</h3>
              <p>Define your preferred trading environment.</p>
            </div>
          </div>

          <div className="settings-field">
            <span>DEFAULT TRADING SESSION</span>
            <select
              value={settings.defaultSession}
              onChange={(event) =>
                updateSetting("defaultSession", event.target.value)
              }
            >
              <option value="Asian">Asian</option>
              <option value="London">London</option>
              <option value="New York">New York</option>
              <option value="London / New York overlap">
                London / New York overlap
              </option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="settings-field">
            <span>PREFERRED INSTRUMENTS</span>
            <p className="settings-field-help">
              Select the instruments you regularly trade.
            </p>

            <div className="instrument-selector">
              {availableInstruments.map((instrument) => {
                const selected =
                  settings.preferredInstruments.includes(instrument)

                return (
                  <button
                    type="button"
                    key={instrument}
                    className={`instrument-option ${
                      selected ? "instrument-option-active" : ""
                    }`}
                    onClick={() => toggleInstrument(instrument)}
                  >
                    {selected && <span>✓</span>}
                    {instrument}
                  </button>
                )
              })}
            </div>
          </div>
        </article>

        {/* RISK MANAGEMENT */}

        <article className="panel settings-card">
          <div className="settings-card-heading">
            <div className="settings-card-icon">03</div>
            <div>
              <h3>Risk Management</h3>
              <p>Set your personal trading risk guidelines.</p>
            </div>
          </div>

          <div className="settings-form-grid">
            <label className="settings-field">
              <span>DEFAULT RISK PER TRADE (%)</span>
              <input
                type="number"
                min="0"
                step="0.1"
                value={settings.riskPerTrade}
                onChange={(event) =>
                  updateSetting("riskPerTrade", event.target.value)
                }
              />
            </label>

            <label className="settings-field">
              <span>DAILY LOSS LIMIT (%)</span>
              <input
                type="number"
                min="0"
                step="0.1"
                value={settings.dailyLossLimit}
                onChange={(event) =>
                  updateSetting("dailyLossLimit", event.target.value)
                }
              />
            </label>
          </div>

          <label className="settings-field">
            <span>MAXIMUM TRADES PER DAY</span>
            <input
              type="number"
              min="1"
              step="1"
              value={settings.maxTradesPerDay}
              onChange={(event) =>
                updateSetting("maxTradesPerDay", event.target.value)
              }
            />
          </label>

          <div className="risk-notice">
            <strong>Risk discipline</strong>
            <p>
              These values are personal guidelines. They do not currently
              enforce trading restrictions or automatically change your
              trade-entry calculations.
            </p>
          </div>
        </article>

        {/* APPEARANCE */}

        <article className="panel settings-card">
          <div className="settings-card-heading">
            <div className="settings-card-icon">04</div>
            <div>
              <h3>Appearance</h3>
              <p>Choose how your trading journal looks.</p>
            </div>
          </div>

          <div className="appearance-preview">
            <div className={`appearance-swatch ${theme}`}>
              <div className="appearance-swatch-sidebar" />
              <div className="appearance-swatch-content">
                <span />
                <span />
                <span />
              </div>
            </div>

            <div className="appearance-description">
              <strong>
                {theme === "dark" ? "Dark appearance" : "Light appearance"}
              </strong>
              <p>
                {theme === "dark"
                  ? "A darker environment for focused analysis."
                  : "A clean, bright environment for your journal."}
              </p>
            </div>

            <button
              type="button"
              className="button button-secondary"
              onClick={onToggleTheme}
            >
              Switch to {theme === "dark" ? "Light" : "Dark"}
            </button>
          </div>
        </article>

        {/* DATA MANAGEMENT */}

        <article className="panel settings-card settings-data-card">
          <div className="settings-card-heading">
            <div className="settings-card-icon">05</div>
            <div>
              <h3>Data Management</h3>
              <p>Keep a backup of your trading records.</p>
            </div>
          </div>

          <div className="data-management-row">
            <div>
              <strong>Export trade records</strong>
              <p>
                Download your recorded trades as a JSON backup.
              </p>
            </div>

            <button
              type="button"
              className="button button-secondary"
              onClick={exportTrades}
            >
              Export JSON
            </button>
          </div>

          <div className="data-management-row">
            <div>
              <strong>Reset preferences</strong>
              <p>
                Restore workspace and trading preferences to their defaults.
                Your trade records will not be affected.
              </p>
            </div>

            <button
              type="button"
              className="button button-secondary"
              onClick={resetSettings}
            >
              Reset preferences
            </button>
          </div>
        </article>

      </div>

      <div className="settings-save-bar">
        <div>
          <strong>Preferences</strong>
          <span>Changes are saved when you click Save Changes.</span>
        </div>

        <button
          type="button"
          className="button button-primary"
          onClick={saveSettings}
        >
          Save Changes
        </button>
      </div>

    </section>
  )
}

export default Settings