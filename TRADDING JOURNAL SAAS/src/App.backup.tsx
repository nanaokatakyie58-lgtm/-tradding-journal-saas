import { useEffect, useMemo, useState } from "react"
import "./App.css"

type IconName =
  | "dashboard"
  | "trades"
  | "analytics"
  | "journal"
  | "settings"
  | "search"
  | "sun"
  | "moon"
  | "bell"
  | "plus"
  | "arrow"
  | "calendar"
  | "filter"
  | "menu"
  | "close"
  | "trend"
  | "target"
  | "clock"
  | "chevron"
  | "external"
  | "check"
  | "download"
  | "logout"

type Trade = {
  id: number
  pair: string
  type: "BUY" | "SELL"
  setup: string
  date: string
  session: string
  riskReward: string
  result: "Win" | "Loss" | "Breakeven"
  pnl: number
}

const icons: Record<IconName, string> = {
  dashboard:
    "M3 3h8v8H3z M13 3h8v5h-8z M13 10h8v11h-8z M3 13h8v8H3z",
  trades:
    "M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01",
  analytics:
    "M3 3v18h18 M7 14l4-4 4 3 6-7",
  journal:
    "M4 3h16v18H4z M8 7h8 M8 11h8 M8 15h5",
  settings:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 3.1-.2-.1a1.7 1.7 0 0 0-1.8.2l-.1.1h-3.6l-.1-.2a1.7 1.7 0 0 0-1.6-1l-.2.1-3.1-1.8.1-.2a1.7 1.7 0 0 0-.2-1.8l-.1-.1v-3.6l.2-.1a1.7 1.7 0 0 0 1-1.6l-.1-.2 1.8-3.1.2.1a1.7 1.7 0 0 0 1.8-.2l.1-.1h3.6l.1.2a1.7 1.7 0 0 0 1.6 1l.2-.1 3.1 1.8-.1.2a1.7 1.7 0 0 0 .2 1.8l.1.1V15z",
  search:
    "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35",
  sun:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v2 M12 20v2 M4.93 4.93l1.42 1.42 M17.65 17.65l1.42 1.42 M2 12h2 M20 12h2 M4.93 19.07l1.42-1.42 M17.65 6.35l1.42-1.42",
  moon:
    "M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13z",
  bell:
    "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
  plus: "M12 5v14 M5 12h14",
  arrow: "M7 17 17 7 M7 7h10v10",
  calendar:
    "M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2z",
  filter:
    "M4 5h16 M7 12h10 M10 19h4",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  close: "M18 6 6 18 M6 6l12 12",
  trend:
    "M3 17l6-6 4 4 8-9 M15 6h6v6",
  target:
    "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  clock:
    "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2",
  chevron: "m9 18 6-6-6-6",
  external: "M14 3h7v7 M10 14 21 3 M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
  check: "M20 6 9 17l-5-5",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
}

function Icon({
  name,
  size = 20,
  strokeWidth = 1.7,
}: {
  name: IconName
  size?: number
  strokeWidth?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  )
}

const sampleTrades: Trade[] = [
  {
    id: 1,
    pair: "EURUSD",
    type: "BUY",
    setup: "Liquidity Sweep + FVG",
    date: "Oct 08, 2026",
    session: "London",
    riskReward: "1:2.5",
    result: "Win",
    pnl: 125,
  },
  {
    id: 2,
    pair: "GBPUSD",
    type: "SELL",
    setup: "MSS + FVG Retest",
    date: "Oct 08, 2026",
    session: "New York",
    riskReward: "1:2",
    result: "Win",
    pnl: 100,
  },
  {
    id: 3,
    pair: "USDCAD",
    type: "SELL",
    setup: "Order Block",
    date: "Oct 07, 2026",
    session: "New York",
    riskReward: "1:1.5",
    result: "Loss",
    pnl: -50,
  },
  {
    id: 4,
    pair: "AUDUSD",
    type: "BUY",
    setup: "Asian Low Sweep",
    date: "Oct 07, 2026",
    session: "London",
    riskReward: "1:3",
    result: "Win",
    pnl: 150,
  },
  {
    id: 5,
    pair: "EURAUD",
    type: "SELL",
    setup: "Premium + MSS",
    date: "Oct 06, 2026",
    session: "New York",
    riskReward: "1:1",
    result: "Breakeven",
    pnl: 0,
  },
]

const chartValues = [24, 31, 27, 43, 37, 51, 46, 62, 57, 71, 66, 83]

const navGroups: {
  label: string
  items: { label: string; icon: IconName }[]
}[] = [
  {
    label: "WORKSPACE",
    items: [
      { label: "Dashboard", icon: "dashboard" },
      { label: "Trade Journal", icon: "journal" },
      { label: "Trade History", icon: "trades" },
      { label: "Analytics", icon: "analytics" },
    ],
  },
  {
    label: "PREFERENCES",
    items: [{ label: "Settings", icon: "settings" }],
  },
]

function App() {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      const savedTheme = localStorage.getItem("tradding-journal-theme")
      return savedTheme === "light" ? "light" : "dark"
    } catch {
      return "dark"
    }
  })

  const [activePage, setActivePage] = useState("Dashboard")
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [range, setRange] = useState("7D")
  const [showNotifications, setShowNotifications] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = theme

    try {
      localStorage.setItem("tradding-journal-theme", theme)
    } catch {
      // The application still works if browser storage is unavailable.
    }
  }, [theme])

  const filteredTrades = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) return sampleTrades

    return sampleTrades.filter((trade) =>
      [
        trade.pair,
        trade.type,
        trade.setup,
        trade.session,
        trade.result,
      ].some((value) => value.toLowerCase().includes(query)),
    )
  }, [search])

  const pageDescriptions: Record<string, string> = {
    Dashboard: "Your trading performance at a glance.",
    "Trade Journal": "Document your analysis, execution, and lessons.",
    "Trade History": "Review your previous trades and outcomes.",
    Analytics: "Understand your edge through performance data.",
    Settings: "Manage your journal preferences.",
  }

  const toggleTheme = () => {
    setTheme((current) => (current === "dark" ? "light" : "dark"))
  }

  const selectPage = (page: string) => {
    setActivePage(page)
    setMobileMenuOpen(false)
  }

  return (
    <div className="app-shell">
      {mobileMenuOpen && (
        <button
          className="mobile-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <span>T</span>
            <span className="brand-mark-dot" />
          </div>

          <div className="brand-copy">
            <strong>TRADDING</strong>
            <span>JOURNAL SAAS</span>
          </div>

          <button
            className="icon-button sidebar-close"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">S</div>
          <div className="workspace-copy">
            <span>MY WORKSPACE</span>
            <strong>Trading Desk</strong>
          </div>
          <Icon name="chevron" size={16} />
        </div>

        <nav className="main-navigation" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-group-label">{group.label}</p>

              {group.items.map((item) => (
                <button
                  key={item.label}
                  className={`nav-item ${
                    activePage === item.label ? "nav-item-active" : ""
                  }`}
                  onClick={() => selectPage(item.label)}
                >
                  <Icon name={item.icon} size={19} />
                  <span>{item.label}</span>

                  {item.label === "Trade Journal" && (
                    <span className="nav-badge">+</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-icon">
              <Icon name="target" size={19} />
            </div>

            <strong>Trade with intention.</strong>
            <p>
              Your edge is built through consistent execution, not individual
              outcomes.
            </p>

            <div className="tip-progress">
              <span />
            </div>

            <small>PROCESS OVER PROFIT</small>
          </div>

          <div className="sidebar-footer">
            <div className="profile-avatar">T</div>
            <div className="profile-copy">
              <strong>My Trading Desk</strong>
              <span>Personal workspace</span>
            </div>
            <button
              className="icon-button profile-menu"
              aria-label="Profile options"
              title="Profile options"
            >
              <Icon name="settings" size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu-button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Icon name="menu" />
            </button>

            <div className="breadcrumb">
              <span>Workspace</span>
              <Icon name="chevron" size={14} />
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="global-search">
              <Icon name="search" size={18} />
              <input
                aria-label="Search trades"
                placeholder="Search trades..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <kbd>⌘ K</kbd>
            </label>

            <div className="topbar-divider" />

            <button
              className="icon-button theme-button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} size={19} />
            </button>

            <div className="notification-wrap">
              <button
                className="icon-button notification-button"
                aria-label="Notifications"
                onClick={() => setShowNotifications((value) => !value)}
              >
                <Icon name="bell" size={19} />
                <span className="notification-dot" />
              </button>

              {showNotifications && (
                <div className="notification-popover">
                  <strong>You're all caught up</strong>
                  <p>
                    Trade reminders and journal updates will appear here.
                  </p>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="page-content">
          <section className="page-heading">
            <div>
              <div className="eyebrow">
                <span className="status-dot" />
                YOUR PERSONAL TRADING WORKSPACE
              </div>

              <h1>{activePage}</h1>
              <p>{pageDescriptions[activePage]}</p>
            </div>

            <div className="heading-actions">
              <button
                className="button button-secondary"
                onClick={() => window.print()}
              >
                <Icon name="download" size={17} />
                <span>Export / Print</span>
              </button>

              <button
                className="button button-primary"
                onClick={() => selectPage("Trade Journal")}
              >
                <Icon name="plus" size={18} />
                <span>New Trade</span>
              </button>
            </div>
          </section>

          <section className="demo-notice">
            <span className="demo-notice-icon">
              <Icon name="check" size={16} />
            </span>

            <p>
              <strong>Preview mode</strong>
              <span>
                Sample data is displayed. Your real trades will appear after we
                connect Supabase.
              </span>
            </p>

            <span className="demo-tag">DEMO DATA</span>
          </section>

          <section className="stats-grid" aria-label="Performance overview">
            <article className="stat-card">
              <div className="stat-topline">
                <span className="stat-label">Net Profit / Loss</span>
                <span className="stat-icon stat-icon-green">
                  <Icon name="trend" size={19} />
                </span>
              </div>

              <div className="stat-value">
                <span className="currency">$</span>325.00
              </div>

              <div className="stat-bottom">
                <span className="change-positive">
                  <Icon name="arrow" size={13} />
                  12.8%
                </span>
                <span>vs. previous period</span>
              </div>

              <div className="mini-bars" aria-hidden="true">
                {[34, 50, 39, 63, 46, 74, 56, 87, 67, 100, 79, 92].map(
                  (height, index) => (
                    <span
                      key={index}
                      style={{ height: `${height}%` }}
                      className={index === 9 ? "mini-bar-highlight" : ""}
                    />
                  ),
                )}
              </div>
            </article>

            <article className="stat-card">
              <div className="stat-topline">
                <span className="stat-label">Win Rate</span>
                <span className="stat-icon stat-icon-blue">
                  <Icon name="target" size={19} />
                </span>
              </div>

              <div className="stat-value">
                60<span className="value-unit">.0%</span>
              </div>

              <div className="stat-bottom">
                <span className="stat-muted">3 wins</span>
                <span>of 5 closed trades</span>
              </div>

              <div className="progress-track">
                <span style={{ width: "60%" }} />
              </div>
            </article>

            <article className="stat-card">
              <div className="stat-topline">
                <span className="stat-label">Total Trades</span>
                <span className="stat-icon stat-icon-purple">
                  <Icon name="trades" size={19} />
                </span>
              </div>

              <div className="stat-value">05</div>

              <div className="stat-bottom">
                <span className="stat-muted">5 closed</span>
                <span>sample records</span>
              </div>

              <div className="trade-count-visual">
                <span className="count-win" />
                <span className="count-win" />
                <span className="count-loss" />
                <span className="count-win" />
                <span className="count-neutral" />
              </div>
            </article>

            <article className="stat-card">
              <div className="stat-topline">
                <span className="stat-label">Average R:R</span>
                <span className="stat-icon stat-icon-gold">
                  <Icon name="target" size={19} />
                </span>
              </div>

              <div className="stat-value">
                2.00<span className="value-unit">R</span>
              </div>

              <div className="stat-bottom">
                <span className="stat-muted">Planned risk-to-reward</span>
              </div>

              <div className="rr-visual">
                <span className="rr-risk" />
                <span className="rr-reward" />
              </div>
            </article>
          </section>

          <section className="primary-grid">
            <article className="panel performance-panel">
              <div className="panel-heading">
                <div>
                  <h2>Performance overview</h2>
                  <p>Illustrative account growth</p>
                </div>

                <div className="range-switcher" aria-label="Chart range">
                  {["7D", "30D", "90D", "ALL"].map((item) => (
                    <button
                      key={item}
                      className={range === item ? "range-active" : ""}
                      onClick={() => setRange(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="chart-summary">
                <div>
                  <strong>+$325.00</strong>
                  <span>
                    <span className="chart-summary-dot" />
                    Illustrative net P/L
                  </span>
                </div>

                <div className="chart-period">
                  <Icon name="calendar" size={15} />
                  <span>{range === "ALL" ? "All time" : `Last ${range}`}</span>
                </div>
              </div>

              <div className="chart-container">
                <div className="chart-y-labels" aria-hidden="true">
                  <span>$400</span>
                  <span>$300</span>
                  <span>$200</span>
                  <span>$100</span>
                  <span>$0</span>
                </div>

                <div className="chart-plot">
                  <div className="chart-grid-lines" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>

                  <svg
                    className="performance-chart"
                    viewBox="0 0 600 220"
                    preserveAspectRatio="none"
                    role="img"
                    aria-label="Illustrative upward-trending performance chart"
                  >
                    <defs>
                      <linearGradient
                        id="chartFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#42d6a4"
                          stopOpacity=".25"
                        />
                        <stop
                          offset="100%"
                          stopColor="#42d6a4"
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>

                    <path
                      d={`M 0 190 ${chartValues
                        .map(
                          (value, index) =>
                            `L ${(index / (chartValues.length - 1)) * 600} ${
                              200 - value * 2
                            }`,
                        )
                        .join(" ")} L 600 220 L 0 220 Z`}
                      fill="url(#chartFill)"
                    />

                    <path
                      d={chartValues
                        .map(
                          (value, index) =>
                            `${index === 0 ? "M" : "L"} ${
                              (index / (chartValues.length - 1)) * 600
                            } ${200 - value * 2}`,
                        )
                        .join(" ")}
                      fill="none"
                      stroke="#42d6a4"
                      strokeWidth="2.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />

                    {chartValues.map((value, index) => (
                      <circle
                        key={index}
                        cx={(index / (chartValues.length - 1)) * 600}
                        cy={200 - value * 2}
                        r={index === chartValues.length - 1 ? 4 : 0}
                        fill="#42d6a4"
                        stroke="var(--panel)"
                        strokeWidth="2"
                        vectorEffect="non-scaling-stroke"
                      />
                    ))}
                  </svg>
                </div>
              </div>

              <div className="chart-x-labels">
                <span>Oct 02</span>
                <span>Oct 03</span>
                <span>Oct 04</span>
                <span>Oct 05</span>
                <span>Oct 06</span>
                <span>Oct 07</span>
                <span>Oct 08</span>
              </div>

              <div className="chart-footer">
                <span>
                  <span className="legend-dot" />
                  Performance trend
                </span>
                <span className="chart-footer-note">
                  Illustrative data, not account equity
                </span>
              </div>
            </article>

            <article className="panel discipline-panel">
              <div className="panel-heading">
                <div>
                  <h2>Execution discipline</h2>
                  <p>Process before outcome</p>
                </div>

                <button
                  className="icon-button"
                  aria-label="Open analytics"
                  onClick={() => selectPage("Analytics")}
                >
                  <Icon name="arrow" size={18} />
                </button>
              </div>

              <div className="discipline-score">
                <div className="score-ring">
                  <svg viewBox="0 0 120 120" aria-label="Score placeholder">
                    <circle
                      cx="60"
                      cy="60"
                      r="48"
                      fill="none"
                      stroke="var(--border)"
                      strokeWidth="8"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="48"
                      fill="none"
                      stroke="#42d6a4"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray="301.59"
                      strokeDashoffset="120.64"
                      transform="rotate(-90 60 60)"
                    />
                  </svg>

                  <div className="score-ring-label">
                    <strong>60</strong>
                    <span>/ 100</span>
                  </div>
                </div>

                <div className="score-description">
                  <strong>Room to improve</strong>
                  <p>
                    Your score will reflect how consistently you follow your
                    documented trading rules.
                  </p>
                </div>
              </div>

              <div className="discipline-metrics">
                <div>
                  <span className="discipline-dot discipline-dot-green" />
                  <span>Model-compliant trades</span>
                  <strong>—</strong>
                </div>
                <div>
                  <span className="discipline-dot discipline-dot-gold" />
                  <span>Rule violations</span>
                  <strong>—</strong>
                </div>
                <div>
                  <span className="discipline-dot discipline-dot-purple" />
                  <span>Emotional entries</span>
                  <strong>—</strong>
                </div>
              </div>

              <div className="discipline-note">
                <Icon name="target" size={17} />
                <p>
                  <strong>Coming next</strong>
                  <span>
                    We'll calculate this score from your actual journal
                    checklist and psychology records.
                  </span>
                </p>
              </div>
            </article>
          </section>

          <section className="secondary-grid">
            <article className="panel trades-panel">
              <div className="panel-heading trades-panel-heading">
                <div>
                  <h2>Recent trades</h2>
                  <p>Your latest recorded activity</p>
                </div>

                <button
                  className="text-button"
                  onClick={() => selectPage("Trade History")}
                >
                  View all <Icon name="chevron" size={15} />
                </button>
              </div>

              <div className="trade-table-wrap">
                <table className="trade-table">
                  <thead>
                    <tr>
                      <th>INSTRUMENT</th>
                      <th>SETUP</th>
                      <th>SESSION</th>
                      <th>R:R</th>
                      <th>RESULT</th>
                      <th>NET P/L</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredTrades.map((trade) => (
                      <tr key={trade.id}>
                        <td>
                          <div className="instrument-cell">
                            <span
                              className={`instrument-icon ${
                                trade.type === "BUY"
                                  ? "instrument-buy"
                                  : "instrument-sell"
                              }`}
                            >
                              {trade.pair.slice(0, 2)}
                            </span>

                            <div>
                              <strong>{trade.pair}</strong>
                              <span
                                className={
                                  trade.type === "BUY"
                                    ? "direction-buy"
                                    : "direction-sell"
                                }
                              >
                                {trade.type}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className="setup-name">{trade.setup}</span>
                          <span className="trade-date">{trade.date}</span>
                        </td>

                        <td>
                          <span className="session-pill">{trade.session}</span>
                        </td>

                        <td className="rr-cell">{trade.riskReward}</td>

                        <td>
                          <span
                            className={`result-pill result-${trade.result.toLowerCase()}`}
                          >
                            <span />
                            {trade.result}
                          </span>
                        </td>

                        <td
                          className={`pnl-cell ${
                            trade.pnl > 0
                              ? "pnl-positive"
                              : trade.pnl < 0
                                ? "pnl-negative"
                                : ""
                          }`}
                        >
                          {trade.pnl > 0 ? "+" : ""}
                          {trade.pnl === 0
                            ? "$0.00"
                            : `${trade.pnl < 0 ? "-$" : "$"}${Math.abs(
                                trade.pnl,
                              ).toFixed(2)}`}
                        </td>
                      </tr>
                    ))}

                    {filteredTrades.length === 0 && (
                      <tr>
                        <td colSpan={6} className="empty-state">
                          No matching sample trades. Try another search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="table-footer">
                <span>
                  Showing {filteredTrades.length} of {sampleTrades.length}{" "}
                  sample trades
                </span>

                <button
                  className="table-footer-link"
                  onClick={() => setSearch("")}
                >
                  Clear search
                </button>
              </div>
            </article>

            <article className="panel sessions-panel">
              <div className="panel-heading">
                <div>
                  <h2>Session breakdown</h2>
                  <p>Illustrative trade distribution</p>
                </div>

                <button
                  className="icon-button"
                  aria-label="Open analytics"
                  onClick={() => selectPage("Analytics")}
                >
                  <Icon name="arrow" size={18} />
                </button>
              </div>

              <div className="session-list">
                <div className="session-row">
                  <div className="session-row-top">
                    <div className="session-title">
                      <span className="session-symbol london-symbol">L</span>
                      <strong>London</strong>
                    </div>
                    <span>2 trades</span>
                  </div>

                  <div className="session-progress">
                    <span style={{ width: "40%" }} />
                  </div>

                  <div className="session-row-bottom">
                    <span>40% of sample trades</span>
                    <strong className="session-win">1 win</strong>
                  </div>
                </div>

                <div className="session-row">
                  <div className="session-row-top">
                    <div className="session-title">
                      <span className="session-symbol ny-symbol">N</span>
                      <strong>New York</strong>
                    </div>
                    <span>3 trades</span>
                  </div>

                  <div className="session-progress">
                    <span style={{ width: "60%" }} />
                  </div>

                  <div className="session-row-bottom">
                    <span>60% of sample trades</span>
                    <strong className="session-win">2 wins</strong>
                  </div>
                </div>
              </div>

              <div className="session-insight">
                <Icon name="clock" size={17} />
                <p>
                  <strong>Build your session edge</strong>
                  <span>
                    Once connected, we'll compare actual win rates and net
                    results for each session.
                  </span>
                </p>
              </div>
            </article>
          </section>

          <footer className="app-footer">
            <span>
              <span className="footer-status-dot" />
              TRADDING JOURNAL SAAS
            </span>

            <span>Built for process, discipline, and continuous improvement.</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App