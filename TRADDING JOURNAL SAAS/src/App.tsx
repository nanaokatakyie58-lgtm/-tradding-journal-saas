import { useEffect, useMemo, useState } from "react"
import "./App.css"
import TradeJournal, { type JournalTrade } from "./TradeJournal"
import TradeHistory from "./TradeHistory"
import {
  loadTrades,
  subscribeToTradeUpdates,
} from "./tradeStorage"
import Analytics from "./Analytics"
import ScreenshotGallery from "./ScreenshotGallery"
import RiskAnalysis from "./RiskAnalysis"
import TradingCalendar from "./TradingCalendar"
import Settings from "./Settings"

type IconName =
  | "dashboard"
  | "trades"
  | "analytics"
  | "journal"
  | "settings"
  | "screenshots"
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
  id: string
  pair: string
  type: "BUY" | "SELL"
  setup: string
  date: string
  session: string
  riskReward: string
  result: "Win" | "Loss" | "Breakeven" | "Open"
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
 screenshots: "M3 3h18v18H3z M7 7h10v10H7z M7 3v4 M17 17v4",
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

function getDashboardTrades(): Trade[] {
  const savedTrades = loadTrades<JournalTrade>()

  return savedTrades.map((trade) => {
    const entry = Number(trade.entry) || 0
    const stopLoss = Number(trade.stopLoss) || 0
    const takeProfit = Number(trade.takeProfit) || 0
    const riskAmount = Number(trade.riskAmount) || 0

    const exitPrice =
      trade.exitPrice === null ||
      trade.exitPrice === undefined ||
      String(trade.exitPrice).trim() === ""
        ? null
        : Number(trade.exitPrice)

    const direction =
      String(trade.direction).toUpperCase() === "BUY"
        ? "BUY"
        : "SELL"

    const riskDistance = Math.abs(entry - stopLoss)
    const rewardDistance = Math.abs(takeProfit - entry)

    const plannedRR =
      riskDistance > 0 ? rewardDistance / riskDistance : 0

    const rawResult = String(trade.result).toLowerCase().trim()

    let result: Trade["result"] = "Open"

    if (["win", "won", "profit", "profitable"].includes(rawResult)) {
      result = "Win"
    } else if (["loss", "lost", "losing"].includes(rawResult)) {
      result = "Loss"
    } else if (
      ["breakeven", "break even", "break-even", "be"].includes(rawResult)
    ) {
      result = "Breakeven"
    }

    let pnl = 0

    if (
      exitPrice !== null &&
      Number.isFinite(exitPrice) &&
      riskDistance > 0 &&
      riskAmount > 0
    ) {
      const movement =
        direction === "BUY"
          ? exitPrice - entry
          : entry - exitPrice

      pnl = (movement / riskDistance) * riskAmount
    } else if (result === "Win") {
      pnl = riskAmount * plannedRR
    } else if (result === "Loss") {
      pnl = -riskAmount
    }

    if (!Number.isFinite(pnl)) pnl = 0

    return {
      id: String(trade.id),
      pair: trade.instrument || "Unknown",
      type: direction,
      setup: trade.setup || "Unspecified",
      date: trade.date || "",
      session: trade.session || "Unspecified",
      riskReward: `1:${plannedRR.toFixed(2)}`,
      result,
      pnl,
    }
  })
}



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
      { label: "Trading Calendar", icon: "calendar" },
      { label: "Analytics", icon: "analytics" },
      { label: "Screenshot Gallery", icon: "screenshots" },
      { label: "Risk Analysis", icon: "target" },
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
  const [tradeToEdit, setTradeToEdit] = useState<JournalTrade | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [range, setRange] = useState("7D")
  const [showNotifications, setShowNotifications] = useState(false)
  const [dashboardTrades, setDashboardTrades] = useState<Trade[]>(
  () => getDashboardTrades(),
)

useEffect(() => {
  const refreshTrades = () => {
    setDashboardTrades(getDashboardTrades())
  }

  const unsubscribe = subscribeToTradeUpdates(refreshTrades)

  window.addEventListener("storage", refreshTrades)
  window.addEventListener("focus", refreshTrades)

  refreshTrades()

  return () => {
    unsubscribe()
    window.removeEventListener("storage", refreshTrades)
    window.removeEventListener("focus", refreshTrades)
  }
}, [])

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

  if (!query) return dashboardTrades

  return dashboardTrades.filter((trade) =>
    [
      trade.pair,
      trade.type,
      trade.setup,
      trade.session,
      trade.result,
    ].some((value) => value.toLowerCase().includes(query)),
  )
}, [search, dashboardTrades])

const closedTrades = dashboardTrades.filter(
  (trade) => trade.result !== "Open",
)

const totalTrades = dashboardTrades.length

const wins = closedTrades.filter(
  (trade) => trade.result === "Win",
).length

const winRate =
  closedTrades.length > 0
    ? (wins / closedTrades.length) * 100
    : 0

const netPnL = closedTrades.reduce(
  (total, trade) => total + trade.pnl,
  0,
)

const averageRR =
  closedTrades.length > 0
    ? closedTrades.reduce(
        (total, trade) =>
          total + Number(trade.riskReward.split(":")[1] || 0),
        0,
      ) / closedTrades.length
    : 0

const sessionStats = [
  "Asian",
  "London",
  "New York",
  "London / New York overlap",
  "Other",
].map((name) => {
  const trades = dashboardTrades.filter(
    (trade) => trade.session.toLowerCase() === name.toLowerCase(),
  )

  const closed = trades.filter((trade) => trade.result !== "Open")
  const wins = closed.filter((trade) => trade.result === "Win").length

  return {
    name,
    count: trades.length,
    wins,
    pnl: closed.reduce((sum, trade) => sum + trade.pnl, 0),
    percentage:
      totalTrades > 0 ? (trades.length / totalTrades) * 100 : 0,
  }
})

const chartTrades = useMemo(() => {
  const now = new Date()
  const cutoff = new Date(now)

  if (range === "7D") cutoff.setDate(now.getDate() - 7)
  else if (range === "30D") cutoff.setDate(now.getDate() - 30)
  else if (range === "90D") cutoff.setDate(now.getDate() - 90)

  return closedTrades
    .filter((trade) => {
      if (range === "ALL") return true

      const date = new Date(`${trade.date}T00:00:00`)
      return !Number.isNaN(date.getTime()) && date >= cutoff && date <= now
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}, [dashboardTrades, range])

const cumulativePnL = chartTrades.reduce<number[]>((values, trade) => {
  const previous = values.length > 0 ? values[values.length - 1] : 0
  values.push(previous + trade.pnl)
  return values
}, [])

const chartMin = Math.min(0, ...cumulativePnL)
const chartMax = Math.max(0, ...cumulativePnL)
const chartSpan = chartMax - chartMin || 1

const plottedValues =
  cumulativePnL.length > 0
    ? cumulativePnL.map(
        (value) => 190 - ((value - chartMin) / chartSpan) * 170,
      )
    : [190, 190]

const chartPath = plottedValues
  .map(
    (value, index) =>
      `${index === 0 ? "M" : "L"} ${
        (index / Math.max(plottedValues.length - 1, 1)) * 600
      } ${value}`,
  )
  .join(" ")

const chartFillPath = `${chartPath} L 600 220 L 0 220 Z`

const formatMoney = (value: number) =>
  `${value < 0 ? "-$" : "$"}${Math.abs(value).toFixed(2)}`
const disciplineScore = useMemo(() => {
  const savedTrades = loadTrades<JournalTrade>()

  const scores: number[] = savedTrades
    .map((trade): number | null => {
      switch (trade.followedRules) {
        case "Yes":
          return 100
        case "Partially":
          return 50
        case "No":
          return 0
        default:
          return null
      }
    })
    .filter((score): score is number => score !== null)

  if (scores.length === 0) return 0

  const totalScore = scores.reduce((total, score) => total + score, 0)

  return Math.round(totalScore / scores.length)
}, [dashboardTrades])
  const pageDescriptions: Record<string, string> = {
    Dashboard: "Your trading performance at a glance.",
    "Trade Journal": "Document your analysis, execution, and lessons.",
    "Trade History": "Review your previous trades and outcomes.",
    "Trading Calendar": "Explore your trading performance day by day.",
    "Screenshot Gallery": "Review your trading evidence, organized by trade.",
    Analytics: "Understand your edge through performance data.",
    "Risk Analysis": "Understand drawdown, risk consistency, losing streaks, and execution discipline.",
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
          <section
  className={`page-heading ${
    activePage === "Screenshot Gallery"
      ? "page-heading-gallery"
      : ""
  }`}
>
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
     {activePage === "Trade Journal" ? (
      <TradeJournal
        tradeToEdit={tradeToEdit}
        onFinishEditing={() => setTradeToEdit(null)}
      />
    ) : activePage === "Trade History" ? (
      <TradeHistory
        onEditTrade={(trade) => {
          setTradeToEdit(trade)
          setActivePage("Trade Journal")
        }}
      />
    ) : activePage === "Trading Calendar" ? (
      <TradingCalendar
        onEditTrade={(trade) => {
          setTradeToEdit(trade)
          setActivePage("Trade Journal")
        }}
      />
          ) : activePage === "Analytics" ? (
            <Analytics />
          ) : activePage === "Risk Analysis" ? (
            <RiskAnalysis />
) : activePage === "Screenshot Gallery" ? (
  <ScreenshotGallery />
) : activePage === "Settings" ? (
  <Settings
    theme={theme}
    onToggleTheme={toggleTheme}
  />
) : (
  <>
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
                <span className="currency">
  {netPnL < 0 ? "-$" : "$"}
</span>
{Math.abs(netPnL).toFixed(2)}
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
              <span className="stat-muted">{wins} wins</span>
<span>of {closedTrades.length} closed trades</span>
              </div>

              <div className="stat-bottom">
               <span className="stat-muted">{wins} wins</span>
<span>of {closedTrades.length} closed trades</span>
              </div>

              <div className="progress-track">
  <span style={{ width: `${winRate}%` }} />
</div>
            </article>

            <article className="stat-card">
              <div className="stat-topline">
                <span className="stat-label">Total Trades</span>
                <span className="stat-icon stat-icon-purple">
                  <Icon name="trades" size={19} />
                </span>
              </div>

              <div className="stat-value">
  {String(totalTrades).padStart(2, "0")}
</div>

              <div className="stat-bottom">
                <span className="stat-muted">
  {closedTrades.length} closed
</span>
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
              {averageRR.toFixed(2)}
<span className="value-unit">R</span>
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
      <p>Cumulative P/L from your saved closed trades</p>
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
      <strong>{formatMoney(chartTrades.reduce((sum, trade) => sum + trade.pnl, 0))}</strong>
      <span>
        <span className="chart-summary-dot" />
        Realized P/L in selected period
      </span>
    </div>

    <div className="chart-period">
      <Icon name="calendar" size={15} />
      <span>{range === "ALL" ? "All time" : `Last ${range}`}</span>
    </div>
  </div>

  {chartTrades.length === 0 ? (
    <div className="empty-state">
      No closed trades in this period. Record a closed trade to display your performance.
    </div>
  ) : (
    <>
      <div className="chart-container">
        <div className="chart-y-labels" aria-hidden="true">
          <span>{formatMoney(chartMax)}</span>
          <span>{formatMoney(chartMax * 0.75 + chartMin * 0.25)}</span>
          <span>{formatMoney((chartMax + chartMin) / 2)}</span>
          <span>{formatMoney(chartMax * 0.25 + chartMin * 0.75)}</span>
          <span>{formatMoney(chartMin)}</span>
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
            aria-label="Cumulative profit and loss from saved closed trades"
          >
            <defs>
              <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#42d6a4" stopOpacity=".25" />
                <stop offset="100%" stopColor="#42d6a4" stopOpacity="0" />
              </linearGradient>
            </defs>

            <path d={chartFillPath} fill="url(#chartFill)" />

            <path
              d={chartPath}
              fill="none"
              stroke="#42d6a4"
              strokeWidth="2.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />

            {plottedValues.map((value, index) => (
              <circle
                key={index}
                cx={(index / Math.max(plottedValues.length - 1, 1)) * 600}
                cy={value}
                r={index === plottedValues.length - 1 ? 4 : 0}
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
        <span>{chartTrades[0]?.date || ""}</span>
        <span>{chartTrades[chartTrades.length - 1]?.date || ""}</span>
      </div>
    </>
  )}

  <div className="chart-footer">
    <span>
      <span className="legend-dot" />
      Cumulative realized P/L
    </span>
    <span className="chart-footer-note">
      Based on recorded trade results and exit prices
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
                      strokeDashoffset={301.59 * (1 - disciplineScore / 100)}
                      transform="rotate(-90 60 60)"
                    />
                  </svg>

                  <div className="score-ring-label">
                    <strong>{disciplineScore}</strong>
                    <span>/ 100</span>
                  </div>
                </div>

                <div className="score-description">
                  <strong>
  {disciplineScore >= 80
    ? "Strong discipline"
    : disciplineScore >= 60
      ? "Making progress"
      : disciplineScore > 0
        ? "Room to improve"
        : "Not enough data"}
</strong>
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
    <strong>
      {loadTrades<JournalTrade>().filter(
        (trade) => trade.followedRules === "Yes"
      ).length}
    </strong>
  </div>

  <div>
    <span className="discipline-dot discipline-dot-gold" />
    <span>Rule violations</span>
    <strong>
      {loadTrades<JournalTrade>().filter(
        (trade) =>
          trade.followedRules === "No" ||
          trade.followedRules === "Partially"
      ).length}
    </strong>
  </div>

  <div>
    <span className="discipline-dot discipline-dot-purple" />
    <span>Emotional entries</span>
    <strong>
      {loadTrades<JournalTrade>().filter(
        (trade) =>
          trade.emotion.toLowerCase().includes("fear") ||
          trade.emotion.toLowerCase().includes("revenge") ||
          trade.emotion.toLowerCase().includes("fomo")
      ).length}
    </strong>
  </div>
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
      No matching trades. Try another search or record a trade.
    </td>
  </tr>
)}
                  </tbody>
                </table>
              </div>

              <div className="table-footer">
                <span>
                 Showing {filteredTrades.length} of {dashboardTrades.length} trades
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
                  <p>Distribution of your recorded trades</p>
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
  {sessionStats.filter((session) => session.count > 0).length === 0 ? (
    <p className="empty-state">
      No trades recorded yet. Your session statistics will appear here.
    </p>
  ) : (
    sessionStats
      .filter((session) => session.count > 0)
      .map((session) => (
        <div className="session-row" key={session.name}>
          <div className="session-row-top">
            <div className="session-title">
              <span className="session-symbol">
                {session.name.charAt(0)}
              </span>
              <strong>{session.name}</strong>
            </div>
            <span>
              {session.count} {session.count === 1 ? "trade" : "trades"}
            </span>
          </div>

          <div className="session-progress">
            <span style={{ width: `${session.percentage}%` }} />
          </div>

          <div className="session-row-bottom">
            <span>{session.percentage.toFixed(1)}% of all trades</span>
            <strong className={session.pnl >= 0 ? "session-win" : "pnl-negative"}>
              {formatMoney(session.pnl)}
            </strong>
          </div>

          <div className="session-row-bottom">
            <span>Closed-trade wins</span>
            <strong>{session.wins}</strong>
          </div>
        </div>
      ))
  )}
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
                 </>
          )}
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