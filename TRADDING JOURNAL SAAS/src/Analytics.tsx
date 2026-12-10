import { useEffect, useMemo, useState } from "react"
import type { CSSProperties } from "react"
import type { JournalTrade } from "./TradeJournal"
import { loadTrades, subscribeToTradeUpdates } from "./tradeStorage"
import SetupPerformanceRanking from "./SetupPerformanceRanking"
import "./analytics.css"

type Outcome = "Win" | "Loss" | "Breakeven" | "Open"
type Range = "7D" | "30D" | "90D" | "ALL"
type AnalysisField =
  | "mss"
  | "fvg"
  | "orderBlock"
  | "zone"
  | "narrative"
  | "entryTF"
  | "structureTF"
  | "analysisTF"
  | "narrativeTF"
  | "followedRules"
  | "emotion"
  | "confidence"

type MetricGroup = {
  name: string
  trades: number
  wins: number
  losses: number
  breakeven: number
  winRate: number
  averageR: number | null
}



function num(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function resultOf(trade: JournalTrade): Outcome {
  const result = String(trade.result ?? "").trim().toLowerCase()

  if (["win", "won"].includes(result)) return "Win"
  if (["loss", "lost"].includes(result)) return "Loss"
  if (["breakeven", "break even", "break-even", "be"].includes(result)) {
    return "Breakeven"
  }

  return "Open"
}

function isClosed(trade: JournalTrade) {
  return resultOf(trade) !== "Open"
}

function realizedR(trade: JournalTrade): number | null {
  if (!isClosed(trade)) return null

  const entry = num(trade.entry)
  const stop = num(trade.stopLoss)
  const exit = num(trade.exitPrice)

  if (entry === null || stop === null || exit === null) return null

  const risk = Math.abs(entry - stop)
  if (risk === 0) return null

  const direction = String(trade.direction ?? "").toLowerCase()

  if (["buy", "long", "bullish"].includes(direction)) {
    return (exit - entry) / risk
  }

  if (["sell", "short", "bearish"].includes(direction)) {
    return (entry - exit) / risk
  }

  return null
}

function plannedRR(trade: JournalTrade): number | null {
  const entry = num(trade.entry)
  const stop = num(trade.stopLoss)
  const target = num(trade.takeProfit)

  if (entry === null || stop === null || target === null) return null

  const risk = Math.abs(entry - stop)
  if (!risk) return null

  return Math.abs(target - entry) / risk
}

function winRate(trades: JournalTrade[]) {
  const closed = trades.filter(isClosed)
  if (!closed.length) return 0

  return (
    (closed.filter((t) => resultOf(t) === "Win").length / closed.length) * 100
  )
}

function disciplineScore(trades: JournalTrade[]): number | null {
  const scored = trades.filter((trade) =>
    ["yes", "no", "partially", "partial"].includes(
      String(trade.followedRules ?? "").trim().toLowerCase(),
    ),
  )

  if (!scored.length) return null

  const total = scored.reduce((sum, trade) => {
    const answer = String(trade.followedRules).trim().toLowerCase()
    if (answer === "yes") return sum + 100
    if (answer === "partially" || answer === "partial") return sum + 50
    return sum
  }, 0)

  return total / scored.length
}

function groupTrades(
  trades: JournalTrade[],
  getName: (trade: JournalTrade) => string,
): MetricGroup[] {
  const map = new Map<string, JournalTrade[]>()

  trades.forEach((trade) => {
    const name = getName(trade).trim() || "Unspecified"
    if (!map.has(name)) map.set(name, [])
    map.get(name)!.push(trade)
  })

  return Array.from(map.entries())
    .map(([name, items]) => {
      const closed = items.filter(isClosed)
      const wins = closed.filter((t) => resultOf(t) === "Win").length
      const losses = closed.filter((t) => resultOf(t) === "Loss").length
      const breakeven = closed.filter(
        (t) => resultOf(t) === "Breakeven",
      ).length

      const rValues = closed
        .map(realizedR)
        .filter((v): v is number => v !== null)

      return {
        name,
        trades: items.length,
        wins,
        losses,
        breakeven,
        winRate: closed.length ? (wins / closed.length) * 100 : 0,
        averageR: rValues.length
          ? rValues.reduce((a, b) => a + b, 0) / rValues.length
          : null,
      }
    })
    .sort((a, b) => b.trades - a.trades)
}

function valueOf(trade: JournalTrade, field: AnalysisField) {
  return String(trade[field] ?? "").trim()
}

function normalize(value: string) {
  return value.trim().toLowerCase()
}

function hasValue(value: string) {
  return (
    value.trim() !== "" &&
    !["unclear", "not assessed", "not recorded", "none", "n/a"].includes(
      normalize(value),
    )
  )
}

function dateOf(trade: JournalTrade) {
  const value = String(trade.date ?? "")
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatDate(value: Date) {
  return value.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })
}

function signed(value: number, suffix = "") {
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}${suffix}`
}

function money(value: number) {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function Metric({
  label,
  value,
  note,
  tone = "neutral",
  icon,
}: {
  label: string
  value: string
  note: string
  tone?: "positive" | "negative" | "gold" | "neutral"
  icon: string
}) {
  return (
    <article className="an-metric">
      <div className="an-metric-top">
        <span className="an-metric-label">{label}</span>
        <span className="an-metric-icon">{icon}</span>
      </div>
      <div className={`an-metric-value tone-${tone}`}>{value}</div>
      <div className="an-metric-note">{note}</div>
    </article>
  )
}

function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="an-section-heading">
      <div>
        {eyebrow && <div className="an-eyebrow">{eyebrow}</div>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  )
}

function PerformanceChart({
  trades,
}: {
  trades: JournalTrade[]
}) {
  const [hovered, setHovered] = useState<number | null>(null)

  const points = useMemo(() => {
    const ordered = trades
      .map((trade) => ({
        trade,
        date: dateOf(trade),
        r: realizedR(trade),
      }))
      .filter(
        (item): item is {
          trade: JournalTrade
          date: Date
          r: number
        } => item.date !== null && item.r !== null,
      )
      .sort((a, b) => a.date.getTime() - b.date.getTime())

    let cumulative = 0

    return ordered.map((item) => {
      cumulative += item.r
      return { ...item, cumulative }
    })
  }, [trades])

  const width = 760
  const height = 260
  const pad = { top: 22, right: 24, bottom: 32, left: 42 }

  const values = points.map((p) => p.cumulative)
  const min = Math.min(0, ...values)
  const max = Math.max(0, ...values)
  const spread = max - min || 1
  const low = min - spread * 0.12
  const high = max + spread * 0.12

  const x = (i: number) =>
    pad.left +
    (points.length <= 1
      ? 0
      : (i / (points.length - 1)) * (width - pad.left - pad.right))

  const y = (value: number) =>
    pad.top +
    ((high - value) / (high - low)) * (height - pad.top - pad.bottom)

  const coordinates = points.map((p, i) => ({
    x: x(i),
    y: y(p.cumulative),
    ...p,
  }))

  const line = coordinates.map((p) => `${p.x},${p.y}`).join(" ")
  const zeroY = y(0)
  const area =
    coordinates.length > 1
      ? `${coordinates[0].x},${zeroY} ${line} ${coordinates[coordinates.length - 1].x},${zeroY}`
      : ""

  const current = hovered !== null ? coordinates[hovered] : null
  const finalR = points.length ? points[points.length - 1].cumulative : 0

  return (
    <section className="an-panel an-chart-panel">
      <div className="an-chart-header">
        <div>
          <div className="an-eyebrow">PERFORMANCE CURVE</div>
          <h2>Cumulative realized R</h2>
          <p>How your measured trade outcomes have accumulated over time.</p>
        </div>

        <div className={`an-chart-total ${finalR >= 0 ? "is-positive" : "is-negative"}`}>
          <span>Net realized R</span>
          <strong>{points.length ? signed(finalR, "R") : "—"}</strong>
        </div>
      </div>

      {coordinates.length < 2 ? (
        <div className="an-chart-empty">
          <span>↗</span>
          <strong>Not enough realized trade data</strong>
          <p>
            Add valid entry, stop-loss and exit prices to at least two closed
            trades to build your performance curve.
          </p>
        </div>
      ) : (
        <>
          <div className="an-chart-tooltip">
            {current ? (
              <>
                <span>{formatDate(current.date)}</span>
                <strong className={current.cumulative >= 0 ? "positive" : "negative"}>
                  {signed(current.cumulative, "R")}
                </strong>
                <small>Trade result: {signed(current.r, "R")}</small>
              </>
            ) : (
              <>
                <span>Latest cumulative performance</span>
                <strong className={finalR >= 0 ? "positive" : "negative"}>
                  {signed(finalR, "R")}
                </strong>
                <small>{points.length} trades with valid realized R</small>
              </>
            )}
          </div>

          <div className="an-svg-wrap">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="an-performance-svg"
              role="img"
              aria-label="Cumulative realized R performance chart"
            >
              <defs>
                <linearGradient id="anChartFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#65D99A" stopOpacity=".24" />
                  <stop offset="100%" stopColor="#65D99A" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
                const yy = pad.top + fraction * (height - pad.top - pad.bottom)
                const value = high - fraction * (high - low)

                return (
                  <g key={fraction}>
                    <line
                      x1={pad.left}
                      x2={width - pad.right}
                      y1={yy}
                      y2={yy}
                      className="an-chart-gridline"
                    />
                    <text x={4} y={yy + 4} className="an-chart-axis-label">
                      {value.toFixed(1)}R
                    </text>
                  </g>
                )
              })}

              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={zeroY}
                y2={zeroY}
                className="an-chart-zero"
              />

              <polygon points={area} fill="url(#anChartFill)" />

              <polyline
                points={line}
                fill="none"
                className="an-chart-line"
              />

              {coordinates.map((point, index) => (
                <g
                  key={`${point.trade.id}-${index}`}
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(null)}
                  tabIndex={0}
                  role="button"
                  aria-label={`${formatDate(point.date)}: ${signed(point.cumulative, "R")}`}
                >
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={hovered === index ? 7 : 4}
                    className="an-chart-point"
                  />
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r="13"
                    fill="transparent"
                  />
                </g>
              ))}
            </svg>
          </div>

          <div className="an-chart-axis">
            <span>{formatDate(points[0].date)}</span>
            <span>{formatDate(points[Math.floor(points.length / 2)].date)}</span>
            <span>{formatDate(points[points.length - 1].date)}</span>
          </div>
        </>
      )}
    </section>
  )
}

function OutcomeDistribution({
  wins,
  losses,
  breakeven,
}: {
  wins: number
  losses: number
  breakeven: number
}) {
  const total = wins + losses + breakeven
  const winPct = total ? (wins / total) * 100 : 0
  const lossPct = total ? (losses / total) * 100 : 0
  const bePct = total ? (breakeven / total) * 100 : 0

  const first = winPct
  const second = first + lossPct

  return (
    <section className="an-panel">
      <div className="an-eyebrow">TRADE OUTCOMES</div>
      <h2>Outcome distribution</h2>
      <p className="an-panel-description">
        Breakdown of your closed trades.
      </p>

      <div className="an-outcome-layout">
        <div
          className="an-donut"
          style={
            {
              "--win": `${first}%`,
              "--loss": `${second}%`,
            } as CSSProperties
          }
        >
          <div className="an-donut-center">
            <strong>{total}</strong>
            <span>Closed trades</span>
          </div>
        </div>

        <div className="an-legend">
          <div>
            <i className="legend-win" />
            <span>Wins</span>
            <strong>{wins}</strong>
            <small>{winPct.toFixed(1)}%</small>
          </div>
          <div>
            <i className="legend-loss" />
            <span>Losses</span>
            <strong>{losses}</strong>
            <small>{lossPct.toFixed(1)}%</small>
          </div>
          <div>
            <i className="legend-be" />
            <span>Breakeven</span>
            <strong>{breakeven}</strong>
            <small>{bePct.toFixed(1)}%</small>
          </div>
        </div>
      </div>
    </section>
  )
}

function GroupPanel({
  title,
  description,
  groups,
  metric = "winRate",
}: {
  title: string
  description: string
  groups: MetricGroup[]
  metric?: "winRate" | "averageR"
}) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? groups : groups.slice(0, 5)

  return (
    <section className="an-panel an-group-panel">
      <div className="an-group-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        {groups.length > 5 && (
          <button
            className="an-text-button"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? "Show less" : "View all"}
          </button>
        )}
      </div>

      {!groups.length ? (
        <div className="an-no-data">No recorded data available yet.</div>
      ) : (
        <div className="an-group-list">
          {visible.map((group) => {
            const value =
              metric === "winRate"
                ? group.winRate
                : group.averageR ?? 0

            const width =
              metric === "winRate"
                ? Math.max(0, Math.min(100, value))
                : Math.max(0, Math.min(100, 50 + value * 10))

            return (
              <div className="an-group-item" key={group.name}>
                <div className="an-group-top">
                  <strong title={group.name}>{group.name}</strong>
                  <span>
                    {metric === "winRate"
                      ? group.wins + group.losses + group.breakeven
                        ? `${group.winRate.toFixed(1)}%`
                        : "No closed trades"
                      : group.averageR === null
                        ? "No R data"
                        : signed(group.averageR, "R")}
                  </span>
                </div>

                <div className="an-bar-track">
                  <div
                    className={`an-bar-fill ${value < 0 && metric === "averageR" ? "is-negative" : ""}`}
                    style={{ width: `${width}%` }}
                  />
                </div>

                <div className="an-group-foot">
                  <span>{group.trades} trades</span>
                  <span>
                    {group.wins}W · {group.losses}L · {group.breakeven}BE
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function ComparisonPanel({
  title,
  description,
  groups,
}: {
  title: string
  description: string
  groups: MetricGroup[]
}) {
  return (
    <section className="an-panel">
      <div className="an-group-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>

      {!groups.length ? (
        <div className="an-no-data">No usable records for this comparison.</div>
      ) : (
        <div className="an-comparison">
          {groups.map((group) => {
            const closed = group.wins + group.losses + group.breakeven

            return (
              <div className="an-comparison-row" key={group.name}>
                <div className="an-comparison-title">
                  <strong>{group.name}</strong>
                  <span>{closed} closed</span>
                </div>
                <div className="an-comparison-bar">
                  <div
                    className="an-comparison-win"
                    style={{ width: `${group.winRate}%` }}
                  />
                </div>
                <div className="an-comparison-stats">
                  <span className="positive">{group.wins} wins</span>
                  <span className="negative">{group.losses} losses</span>
                  <strong>
                    {closed ? `${group.winRate.toFixed(1)}%` : "—"}
                  </strong>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default function Analytics() {
  const [trades, setTrades] = useState<JournalTrade[]>(() => loadTrades())
  const [range, setRange] = useState<Range>("ALL")
  const [instrument, setInstrument] = useState("All instruments")
  const [session, setSession] = useState("All sessions")
  const [setup, setSetup] = useState("All setups")
  const [section, setSection] = useState("overview")

  useEffect(() => {
    const refresh = () => setTrades(loadTrades())
    const unsubscribe = subscribeToTradeUpdates(refresh)

    window.addEventListener("focus", refresh)

    return () => {
      unsubscribe()
      window.removeEventListener("focus", refresh)
    }
  }, [])

  const instruments = useMemo(
    () => [...new Set(trades.map((t) => String(t.instrument ?? "").trim()).filter(Boolean))].sort(),
    [trades],
  )

  const sessions = useMemo(
    () => [...new Set(trades.map((t) => String(t.session ?? "").trim()).filter(Boolean))].sort(),
    [trades],
  )

  const setups = useMemo(
    () => [...new Set(trades.map((t) => String(t.setup ?? "").trim()).filter(Boolean))].sort(),
    [trades],
  )

  const filteredTrades = useMemo(() => {
    const now = new Date()
    const cutoff = new Date(now)

    if (range === "7D") cutoff.setDate(now.getDate() - 7)
    if (range === "30D") cutoff.setDate(now.getDate() - 30)
    if (range === "90D") cutoff.setDate(now.getDate() - 90)

    return trades.filter((trade) => {
      if (instrument !== "All instruments" && trade.instrument !== instrument) {
        return false
      }

      if (session !== "All sessions" && trade.session !== session) {
        return false
      }

      if (setup !== "All setups" && trade.setup !== setup) {
        return false
      }

      if (range !== "ALL") {
        const date = dateOf(trade)
        if (!date || date < cutoff || date > now) return false
      }

      return true
    })
  }, [trades, range, instrument, session, setup])

  const closedTrades = useMemo(
    () => filteredTrades.filter(isClosed),
    [filteredTrades],
  )

  const wins = closedTrades.filter((t) => resultOf(t) === "Win").length
  const losses = closedTrades.filter((t) => resultOf(t) === "Loss").length
  const breakeven = closedTrades.filter((t) => resultOf(t) === "Breakeven").length
  const openTrades = filteredTrades.filter((t) => resultOf(t) === "Open").length

  const winRateValue = winRate(filteredTrades)
  const discipline = disciplineScore(filteredTrades)

  const rValues = closedTrades
    .map(realizedR)
    .filter((v): v is number => v !== null)

  const averageR = rValues.length
    ? rValues.reduce((a, b) => a + b, 0) / rValues.length
    : null

  const totalR = rValues.reduce((a, b) => a + b, 0)

  const rrValues = filteredTrades
    .map(plannedRR)
    .filter((v): v is number => v !== null)

  const averageRR = rrValues.length
    ? rrValues.reduce((a, b) => a + b, 0) / rrValues.length
    : null

  const riskValues = filteredTrades
    .map((t) => num(t.riskAmount))
    .filter((v): v is number => v !== null && v > 0)

  const averageRisk = riskValues.length
    ? riskValues.reduce((a, b) => a + b, 0) / riskValues.length
    : null

  const expectancy = rValues.length ? totalR / rValues.length : null

  const profitFactor = (() => {
    const positive = rValues.filter((v) => v > 0).reduce((a, b) => a + b, 0)
    const negative = Math.abs(rValues.filter((v) => v < 0).reduce((a, b) => a + b, 0))
    if (negative === 0) return positive > 0 ? Infinity : null
    return positive / negative
  })()

  const setupGroups = useMemo(
    () => groupTrades(filteredTrades, (t) => t.setup || "Unspecified setup"),
    [filteredTrades],
  )

  const sessionGroups = useMemo(
    () => groupTrades(filteredTrades, (t) => t.session || "Unspecified session"),
    [filteredTrades],
  )

  const instrumentGroups = useMemo(
    () => groupTrades(filteredTrades, (t) => t.instrument || "Unspecified"),
    [filteredTrades],
  )

  const emotionGroups = useMemo(
    () =>
      groupTrades(
        filteredTrades.filter((t) => hasValue(String(t.emotion ?? "")) && isClosed(t)),
        (t) => String(t.emotion),
      ),
    [filteredTrades],
  )

  const confidenceGroups = useMemo(
    () =>
      groupTrades(
        filteredTrades.filter((t) => hasValue(String(t.confidence ?? "")) && isClosed(t)),
        (t) => String(t.confidence),
      ),
    [filteredTrades],
  )

  const ruleGroups = useMemo(
    () => groupTrades(filteredTrades, (t) => String(t.followedRules || "Not recorded")),
    [filteredTrades],
  )

  const smcCompare = (field: AnalysisField, label: string) => {
    const relevant = filteredTrades.filter((trade) =>
      ["yes", "no"].includes(normalize(valueOf(trade, field))),
    )

    return groupTrades(relevant, (trade) =>
      normalize(valueOf(trade, field)) === "yes"
        ? `${label}: Yes`
        : `${label}: No`,
    ).sort((a, b) => a.name.localeCompare(b.name))
  }

  const mssGroups = useMemo(() => smcCompare("mss", "MSS"), [filteredTrades])
  const fvgGroups = useMemo(() => smcCompare("fvg", "FVG"), [filteredTrades])
  const obGroups = useMemo(
    () => smcCompare("orderBlock", "Order block"),
    [filteredTrades],
  )

  const narrativeGroups = useMemo(
    () =>
      groupTrades(
        filteredTrades.filter((t) => hasValue(valueOf(t, "narrative")) && isClosed(t)),
        (t) => valueOf(t, "narrative"),
      ),
    [filteredTrades],
  )

  const zoneGroups = useMemo(
    () =>
      groupTrades(
        filteredTrades.filter((t) => hasValue(valueOf(t, "zone")) && isClosed(t)),
        (t) => valueOf(t, "zone"),
      ),
    [filteredTrades],
  )

  const entryGroups = useMemo(
    () =>
      groupTrades(
        filteredTrades.filter((t) => hasValue(valueOf(t, "entryTF")) && isClosed(t)),
        (t) => valueOf(t, "entryTF"),
      ),
    [filteredTrades],
  )

  const sweepRecorded = filteredTrades.filter((t) =>
    hasValue(String(t.liquiditySwept ?? "")),
  ).length

  const mssRecorded = filteredTrades.filter((t) =>
    ["yes", "no"].includes(normalize(String(t.mss ?? ""))),
  ).length

  const fvgRecorded = filteredTrades.filter((t) =>
    ["yes", "no"].includes(normalize(String(t.fvg ?? ""))),
  ).length

  const topSetup = setupGroups
    .filter((g) => g.name !== "Unspecified setup" && g.wins + g.losses + g.breakeven >= 3)
    .sort((a, b) => b.winRate - a.winRate)[0]

  const topSession = sessionGroups
    .filter((g) => g.name !== "Unspecified session" && g.wins + g.losses + g.breakeven >= 3)
    .sort((a, b) => b.winRate - a.winRate)[0]

  const clearFilters = () => {
    setRange("ALL")
    setInstrument("All instruments")
    setSession("All sessions")
    setSetup("All setups")
  }

  const hasFilters =
    range !== "ALL" ||
    instrument !== "All instruments" ||
    session !== "All sessions" ||
    setup !== "All setups"

  if (!trades.length) {
    return (
      <div className="an-page">
        <div className="an-empty-state">
          <div className="an-empty-icon">↗</div>
          <h1>Your performance dashboard awaits</h1>
          <p>
            Add trades to your journal to start measuring your execution,
            realized R, setups and trading behaviour.
          </p>
        </div>
      </div>
    )
  }

  return (
    <main className="an-page">
      <header className="an-header">
        <div>
          <div className="an-eyebrow">YOUR TRADING PERFORMANCE</div>
          <h1>Analytics <span>Overview</span></h1>
          <p>Turn your trading history into measurable insight.</p>
        </div>

        <div className="an-header-status">
          <span className="an-live-dot" />
          <span>{filteredTrades.length} trades in view</span>
        </div>
      </header>

      <section className="an-filterbar">
        <div className="an-filter-title">
          <span>⌁</span>
          <strong>Explore data</strong>
        </div>

        <div className="an-filter-fields">
          <label>
            <span>Instrument</span>
            <select value={instrument} onChange={(e) => setInstrument(e.target.value)}>
              <option>All instruments</option>
              {instruments.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>

          <label>
            <span>Session</span>
            <select value={session} onChange={(e) => setSession(e.target.value)}>
              <option>All sessions</option>
              {sessions.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>

          <label>
            <span>Setup</span>
            <select value={setup} onChange={(e) => setSetup(e.target.value)}>
              <option>All setups</option>
              {setups.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
        </div>

        {hasFilters && (
          <button className="an-clear-filter" onClick={clearFilters}>
            Reset filters ×
          </button>
        )}
      </section>

      <nav className="an-range-tabs" aria-label="Analytics date range">
        {(["7D", "30D", "90D", "ALL"] as Range[]).map((item) => (
          <button
            key={item}
            className={range === item ? "active" : ""}
            onClick={() => setRange(item)}
          >
            {item === "ALL" ? "All time" : item}
          </button>
        ))}
        <span className="an-range-caption">
          {range === "ALL" ? "Entire journal" : `Last ${range}`}
        </span>
      </nav>

      <div className="an-section-tabs">
        {[
          ["overview", "Overview"],
          ["setups", "Setups & markets"],
          ["smc", "SMC / ICT"],
          ["psychology", "Psychology"],
        ].map(([id, label]) => (
          <button
            key={id}
            className={section === id ? "active" : ""}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {section === "overview" && (
        <>
          <div className="an-metrics-grid">
            <Metric
              icon="◈"
              label="Win rate"
              value={`${winRateValue.toFixed(1)}%`}
              note={`${wins} wins from ${closedTrades.length} closed trades`}
              tone={winRateValue >= 50 ? "positive" : "negative"}
            />
            <Metric
              icon="↗"
              label="Net realized R"
              value={rValues.length ? signed(totalR, "R") : "—"}
              note={`${rValues.length} trades with valid realized R`}
              tone={totalR >= 0 ? "positive" : "negative"}
            />
            <Metric
              icon="◎"
              label="Expectancy"
              value={expectancy === null ? "—" : signed(expectancy, "R")}
              note="Average realized R per measured trade"
              tone={expectancy !== null && expectancy >= 0 ? "positive" : "negative"}
            />
            <Metric
              icon="◉"
              label="Profit factor"
              value={
                profitFactor === null
                  ? "—"
                  : profitFactor === Infinity
                    ? "∞"
                    : profitFactor.toFixed(2)
              }
              note="Gross positive R ÷ gross negative R"
              tone={profitFactor !== null && profitFactor >= 1 ? "positive" : "negative"}
            />
          </div>

          <div className="an-primary-grid">
            <PerformanceChart trades={filteredTrades} />
            <OutcomeDistribution wins={wins} losses={losses} breakeven={breakeven} />
          </div>

          <div className="an-secondary-grid">
            <section className="an-panel">
              <div className="an-eyebrow">EXECUTION QUALITY</div>
              <h2>Discipline & risk</h2>
              <p className="an-panel-description">
                Measures based on information recorded in your journal.
              </p>

              <div className="an-quality-list">
                <div>
                  <span>Rule adherence</span>
                  <strong>{discipline === null ? "—" : `${discipline.toFixed(0)}%`}</strong>
                </div>
                <div className="an-quality-track">
                  <span style={{ width: `${discipline ?? 0}%` }} />
                </div>

                <div>
                  <span>Average planned R:R</span>
                  <strong>{averageRR === null ? "—" : `${averageRR.toFixed(2)}R`}</strong>
                </div>
                <div>
                  <span>Average realized R</span>
                  <strong className={averageR !== null && averageR >= 0 ? "positive" : "negative"}>
                    {averageR === null ? "—" : signed(averageR, "R")}
                  </strong>
                </div>
                <div>
                  <span>Average risk amount</span>
                  <strong>{averageRisk === null ? "—" : money(averageRisk)}</strong>
                </div>
                <div>
                  <span>Open trades</span>
                  <strong>{openTrades}</strong>
                </div>
              </div>
            </section>

            <section className="an-panel an-insight-panel">
              <div className="an-eyebrow">DATA HIGHLIGHTS</div>
              <h2>What stands out</h2>
              <p className="an-panel-description">
                Highlights from the current filtered sample.
              </p>

              <div className="an-insight">
                <span className="an-insight-icon">✦</span>
                <div>
                  <small>Strongest setup</small>
                  <strong>{topSetup?.name ?? "Not enough data"}</strong>
                  <p>
                    {topSetup
                      ? `${topSetup.winRate.toFixed(1)}% win rate across ${topSetup.wins + topSetup.losses + topSetup.breakeven} closed trades.`
                      : "A minimum of three closed trades is required."}
                  </p>
                </div>
              </div>

              <div className="an-insight">
                <span className="an-insight-icon">◷</span>
                <div>
                  <small>Strongest session</small>
                  <strong>{topSession?.name ?? "Not enough data"}</strong>
                  <p>
                    {topSession
                      ? `${topSession.winRate.toFixed(1)}% win rate across ${topSession.wins + topSession.losses + topSession.breakeven} closed trades.`
                      : "A minimum of three closed trades is required."}
                  </p>
                </div>
              </div>

              <div className="an-insight">
                <span className="an-insight-icon">⌁</span>
                <div>
                  <small>Records with realized R</small>
                  <strong>{rValues.length} / {closedTrades.length}</strong>
                  <p>Closed trades with sufficient entry, stop and exit data.</p>
                </div>
              </div>
            </section>
          </div>
        </>
      )}

      {section === "setups" && (
        <>
          <SectionHeading
            eyebrow="EDGE DISCOVERY"
            title="Setups & markets"
            description="Investigate where your recorded trading performance is strongest."
          />

          <div className="an-two-grid">
            <GroupPanel
              title="Session performance"
              description="Win rate across your recorded trading sessions."
              groups={sessionGroups}
            />
            <GroupPanel
              title="Instrument performance"
              description="Compare results across the markets you trade."
              groups={instrumentGroups}
            />
            <GroupPanel
              title="Setup performance"
              description="Compare your named setups by closed-trade win rate."
              groups={setupGroups}
            />
            <GroupPanel
              title="Entry timeframe"
              description="Performance by recorded entry timeframe."
              groups={entryGroups}
            />
          </div>

          <div className="an-ranking-wrap">
            <SetupPerformanceRanking trades={filteredTrades} />
          </div>
        </>
      )}

      {section === "smc" && (
        <>
          <SectionHeading
            eyebrow="TRADE MODEL ANALYSIS"
            title="SMC / ICT performance"
            description="Compare recorded confirmations and market conditions with your trade outcomes."
          />

          <div className="an-smc-summary">
            <div>
              <span>MSS recorded</span>
              <strong>{mssRecorded}<small> / {filteredTrades.length}</small></strong>
            </div>
            <div>
              <span>FVG recorded</span>
              <strong>{fvgRecorded}<small> / {filteredTrades.length}</small></strong>
            </div>
            <div>
              <span>Liquidity sweep recorded</span>
              <strong>{sweepRecorded}<small> / {filteredTrades.length}</small></strong>
            </div>
          </div>

          <div className="an-two-grid">
            <ComparisonPanel
              title="Market structure shift"
              description="Outcomes when MSS was marked present or absent."
              groups={mssGroups}
            />
            <ComparisonPanel
              title="Fair value gap"
              description="Outcomes when an FVG was marked present or absent."
              groups={fvgGroups}
            />
            <ComparisonPanel
              title="Order block"
              description="Compare trades marked with or without an order block."
              groups={obGroups}
            />
            <GroupPanel
              title="Market narrative"
              description="Performance by recorded bullish, bearish or other narrative."
              groups={narrativeGroups}
            />
            <GroupPanel
              title="Price zone"
              description="Compare recorded premium, discount and equilibrium entries."
              groups={zoneGroups}
            />
          </div>

          <div className="an-disclaimer">
            These comparisons are descriptive, not proof of causation. A
            recorded condition may be associated with an outcome without
            causing it. Consider sample size and market context.
          </div>
        </>
      )}

      {section === "psychology" && (
        <>
          <SectionHeading
            eyebrow="EXECUTION & BEHAVIOUR"
            title="Psychology and discipline"
            description="Review the relationship between your recorded decisions and outcomes."
          />

          <div className="an-two-grid">
            <GroupPanel
              title="Rule adherence"
              description="Outcomes grouped by your recorded rule-following response."
              groups={ruleGroups}
            />
            <GroupPanel
              title="Emotional state"
              description="Performance alongside the emotion recorded before entry."
              groups={emotionGroups}
            />
            <GroupPanel
              title="Setup confidence"
              description="Compare low, medium and high confidence records."
              groups={confidenceGroups}
            />
            <section className="an-panel">
              <div className="an-eyebrow">DISCIPLINE SCORE</div>
              <h2>Execution consistency</h2>
              <div className="an-discipline-display">
                <strong>{discipline === null ? "—" : `${discipline.toFixed(0)}%`}</strong>
                <span>Recorded rule adherence</span>
              </div>
              <div className="an-quality-track an-large-track">
                <span style={{ width: `${discipline ?? 0}%` }} />
              </div>
              <p className="an-panel-description">
                Yes = 100 points, Partially = 50 points and No = 0 points.
                Unrecorded responses are excluded.
              </p>
            </section>
          </div>
        </>
      )}

      <footer className="an-footer">
        Analytics are calculated from your locally saved journal records.
        Realized R uses entry, stop-loss, exit price and trade direction. It
        does not use cash profit/loss. Missing data is excluded from calculations.
        Small samples should not be treated as reliable evidence of a trading edge.
      </footer>
    </main>
  )
}