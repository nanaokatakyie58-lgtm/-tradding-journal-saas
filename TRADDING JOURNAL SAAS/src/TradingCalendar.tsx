import { useEffect, useMemo, useState } from "react"
import type { JournalTrade } from "./TradeJournal"
import {
  loadTrades,
  subscribeToTradeUpdates,
} from "./tradeStorage"
import TradeHistoryScreenshots from "./TradeHistoryScreenshots"
import "./TradingCalendar.css"

type TradingCalendarProps = {
  onEditTrade: (trade: JournalTrade) => void
}

type DaySummary = {
  trades: JournalTrade[]
  closedTrades: JournalTrade[]
  pnl: number
  wins: number
  losses: number
  breakeven: number
  open: number
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

function normalize(value: unknown): string {
  return String(value ?? "").trim().toLowerCase()
}

function resultCategory(value: unknown): "Win" | "Loss" | "Breakeven" | "Open" {
  const result = normalize(value)

  if (["win", "won", "profit", "profitable"].includes(result)) {
    return "Win"
  }

  if (["loss", "lost", "losing"].includes(result)) {
    return "Loss"
  }

  if (["breakeven", "break even", "break-even", "be"].includes(result)) {
    return "Breakeven"
  }

  return "Open"
}

function calculateTradePnL(trade: JournalTrade): number {
  const result = resultCategory(trade.result)

  if (result === "Open") return 0
  if (result === "Breakeven") return 0

  const risk = Number(trade.riskAmount) || 0
  const entry = Number(trade.entry)
  const stopLoss = Number(trade.stopLoss)
  const takeProfit = Number(trade.takeProfit)

  if (trade.exitPrice !== null && trade.exitPrice !== undefined) {
    const exit = Number(trade.exitPrice)
    const riskDistance = Math.abs(entry - stopLoss)

    if (
      Number.isFinite(exit) &&
      Number.isFinite(entry) &&
      Number.isFinite(riskDistance) &&
      riskDistance > 0 &&
      risk > 0
    ) {
      const direction = normalize(trade.direction)
      const movement =
        direction === "buy" || direction === "long"
          ? exit - entry
          : entry - exit

      return (movement / riskDistance) * risk
    }
  }

  if (
    result === "Win" &&
    Number.isFinite(entry) &&
    Number.isFinite(stopLoss) &&
    Number.isFinite(takeProfit)
  ) {
    const riskDistance = Math.abs(entry - stopLoss)
    const rewardDistance = Math.abs(takeProfit - entry)

    if (riskDistance > 0 && risk > 0) {
      return (rewardDistance / riskDistance) * risk
    }
  }

  if (result === "Win") return risk
  if (result === "Loss") return -risk

  return 0
}

function formatMoney(value: number): string {
  const absolute = Math.abs(value)

  const formatted = absolute.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

  if (value > 0) return `+$${formatted}`
  if (value < 0) return `-$${formatted}`

  return "$0.00"
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "—"
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No"
  }

  return String(value)
}

function localDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

function makeDaySummary(trades: JournalTrade[]): DaySummary {
  const closedTrades = trades.filter(
    (trade) => resultCategory(trade.result) !== "Open",
  )

  const pnl = closedTrades.reduce(
    (total, trade) => total + calculateTradePnL(trade),
    0,
  )

  return {
    trades,
    closedTrades,
    pnl,
    wins: trades.filter(
      (trade) => resultCategory(trade.result) === "Win",
    ).length,
    losses: trades.filter(
      (trade) => resultCategory(trade.result) === "Loss",
    ).length,
    breakeven: trades.filter(
      (trade) => resultCategory(trade.result) === "Breakeven",
    ).length,
    open: trades.filter(
      (trade) => resultCategory(trade.result) === "Open",
    ).length,
  }
}

function dayStatus(summary: DaySummary): string {
  if (summary.closedTrades.length === 0) {
    return summary.open > 0 ? "pending" : "empty"
  }

  if (summary.pnl > 0.005) return "profit"
  if (summary.pnl < -0.005) return "loss"

  return "breakeven"
}

function DetailSection({
  title,
  fields,
}: {
  title: string
  fields: [string, unknown][]
}) {
  return (
    <section className="calendar-detail-section">
      <h3>{title}</h3>

      <div className="calendar-detail-grid">
        {fields.map(([label, value]) => (
          <div className="calendar-detail-item" key={label}>
            <span>{label}</span>
            <strong>{displayValue(value)}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function TradingCalendar({
  onEditTrade,
}: TradingCalendarProps) {
  const [trades, setTrades] = useState<JournalTrade[]>([])
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date()

    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedTrade, setSelectedTrade] =
    useState<JournalTrade | null>(null)

  useEffect(() => {
    const refreshTrades = () => {
      setTrades(loadTrades<JournalTrade>())
    }

    refreshTrades()

    const unsubscribe = subscribeToTradeUpdates(refreshTrades)

    const handleStorageChange = (event: StorageEvent) => {
      if (
        event.key === "tradding-journal-trades" ||
        event.key === null
      ) {
        refreshTrades()
      }
    }

    window.addEventListener("storage", handleStorageChange)
    window.addEventListener("focus", refreshTrades)

    return () => {
      unsubscribe()
      window.removeEventListener("storage", handleStorageChange)
      window.removeEventListener("focus", refreshTrades)
    }
  }, [])

  const tradesByDate = useMemo(() => {
    const grouped = new Map<string, JournalTrade[]>()

    for (const trade of trades) {
      if (!trade.date) continue

      const existing = grouped.get(trade.date) ?? []
      existing.push(trade)
      grouped.set(trade.date, existing)
    }

    for (const dayTrades of grouped.values()) {
      dayTrades.sort((a, b) =>
        (a.instrument || "").localeCompare(b.instrument || ""),
      )
    }

    return grouped
  }, [trades])

  const monthDays = useMemo(() => {
    const year = visibleMonth.getFullYear()
    const month = visibleMonth.getMonth()

    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)

    // Monday-first calendar.
    const leadingDays = (firstDay.getDay() + 6) % 7
    const cells: (Date | null)[] = []

    for (let i = 0; i < leadingDays; i++) {
      cells.push(null)
    }

    for (let day = 1; day <= lastDay.getDate(); day++) {
      cells.push(new Date(year, month, day))
    }

    while (cells.length % 7 !== 0) {
      cells.push(null)
    }

    return cells
  }, [visibleMonth])

  const monthStats = useMemo(() => {
    const prefix = `${visibleMonth.getFullYear()}-${String(
      visibleMonth.getMonth() + 1,
    ).padStart(2, "0")}`

    let totalTrades = 0
    let totalClosed = 0
    let totalOpen = 0
    let totalPnL = 0
    let winningDays = 0
    let losingDays = 0
    let breakevenDays = 0

    for (const [date, dayTrades] of tradesByDate.entries()) {
      if (!date.startsWith(prefix)) continue

      const summary = makeDaySummary(dayTrades)

      totalTrades += summary.trades.length
      totalClosed += summary.closedTrades.length
      totalOpen += summary.open
      totalPnL += summary.pnl

      const status = dayStatus(summary)

      if (status === "profit") winningDays++
      if (status === "loss") losingDays++
      if (status === "breakeven") breakevenDays++
    }

    return {
      totalTrades,
      totalClosed,
      totalOpen,
      totalPnL,
      winningDays,
      losingDays,
      breakevenDays,
    }
  }, [visibleMonth, tradesByDate])

  const selectedDateTrades = selectedDate
    ? tradesByDate.get(selectedDate) ?? []
    : []

  const selectedDateSummary = makeDaySummary(selectedDateTrades)

  const previousMonth = () => {
    setVisibleMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() - 1, 1),
    )
  }

  const nextMonth = () => {
    setVisibleMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + 1, 1),
    )
  }

  const goToCurrentMonth = () => {
    const now = new Date()

    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1))
  }

  function openTrade(trade: JournalTrade) {
    setSelectedTrade(trade)
  }

  function closeTradeDetails() {
    setSelectedTrade(null)
  }

  function editTrade() {
    if (!selectedTrade) return

    const tradeToEdit = selectedTrade

    setSelectedTrade(null)
    setSelectedDate(null)

    onEditTrade(tradeToEdit)
  }

  return (
    <div className="trading-calendar">
      <header className="calendar-page-heading">
        <div>
          <span className="calendar-eyebrow">PERFORMANCE WORKSPACE</span>
          <h2>Trading Calendar</h2>
          <p>
            Review your trading consistency, daily results, and recorded
            setups.
          </p>
        </div>

        <button
          type="button"
          className="calendar-today-button"
          onClick={goToCurrentMonth}
        >
          Today
        </button>
      </header>

      <section className="calendar-overview">
        <article className="calendar-stat-card">
          <span>Trades this month</span>
          <strong>{monthStats.totalTrades}</strong>
          <small>{monthStats.totalClosed} closed trades</small>
        </article>

        <article className="calendar-stat-card">
          <span>Realized P/L</span>
          <strong
            className={
              monthStats.totalPnL > 0
                ? "calendar-positive"
                : monthStats.totalPnL < 0
                  ? "calendar-negative"
                  : ""
            }
          >
            {formatMoney(monthStats.totalPnL)}
          </strong>
          <small>{monthStats.totalOpen} open / unclassified</small>
        </article>

        <article className="calendar-stat-card">
          <span>Profitable days</span>
          <strong className="calendar-positive">
            {monthStats.winningDays}
          </strong>
          <small>Based on combined daily P/L</small>
        </article>

        <article className="calendar-stat-card">
          <span>Losing days</span>
          <strong className="calendar-negative">
            {monthStats.losingDays}
          </strong>
          <small>
            {monthStats.breakevenDays} breakeven days
          </small>
        </article>
      </section>

      <section className="calendar-panel">
        <div className="calendar-toolbar">
          <div>
            <span className="calendar-eyebrow">MONTHLY OVERVIEW</span>
            <h3>
              {MONTHS[visibleMonth.getMonth()]}{" "}
              {visibleMonth.getFullYear()}
            </h3>
          </div>

          <div className="calendar-month-controls">
            <button
              type="button"
              onClick={previousMonth}
              aria-label="Previous month"
            >
              ←
            </button>

            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
            >
              →
            </button>
          </div>
        </div>

        <div className="calendar-legend">
          <span>
            <i className="legend-dot profit" /> Profitable
          </span>
          <span>
            <i className="legend-dot loss" /> Losing
          </span>
          <span>
            <i className="legend-dot breakeven" /> Breakeven
          </span>
          <span>
            <i className="legend-dot pending" /> Open trades only
          </span>
          <span>
            <i className="legend-dot empty" /> No trades
          </span>
        </div>

        <div className="calendar-grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
            (weekday) => (
              <div className="calendar-weekday" key={weekday}>
                {weekday}
              </div>
            ),
          )}

          {monthDays.map((date, index) => {
            if (!date) {
              return (
                <div
                  className="calendar-day calendar-day-blank"
                  key={`blank-${index}`}
                />
              )
            }

            const dateKey = localDateKey(date)
            const dayTrades = tradesByDate.get(dateKey) ?? []
            const summary = makeDaySummary(dayTrades)
            const status = dayStatus(summary)
            const today = dateKey === localDateKey(new Date())
            const selected = selectedDate === dateKey

            return (
              <button
                type="button"
                key={dateKey}
                className={[
                  "calendar-day",
                  `calendar-day-${status}`,
                  today ? "calendar-day-today" : "",
                  selected ? "calendar-day-selected" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => {
                  setSelectedTrade(null)
                  setSelectedDate(dateKey)
                }}
                aria-label={`${dateKey}, ${dayTrades.length} trades`}
              >
                <div className="calendar-day-top">
                  <span className="calendar-day-number">
                    {date.getDate()}
                  </span>

                  {dayTrades.length > 0 && (
                    <span className="calendar-trade-count">
                      {dayTrades.length}
                    </span>
                  )}
                </div>

                {dayTrades.length > 0 ? (
                  <div className="calendar-day-content">
                    <strong
                      className={
                        summary.pnl > 0
                          ? "calendar-positive"
                          : summary.pnl < 0
                            ? "calendar-negative"
                            : ""
                      }
                    >
                      {summary.closedTrades.length > 0
                        ? formatMoney(summary.pnl)
                        : "Open"}
                    </strong>

                    <span>
                      {summary.wins}W · {summary.losses}L
                      {summary.open > 0 ? ` · ${summary.open}O` : ""}
                    </span>
                  </div>
                ) : (
                  <span className="calendar-no-trades">No trades</span>
                )}
              </button>
            )
          })}
        </div>

        <div className="calendar-footer-note">
          <span>
            {monthStats.totalTrades} trades recorded this month
          </span>
          <span>
            {monthStats.totalClosed} closed · {monthStats.totalOpen} open
          </span>
        </div>
      </section>

      {selectedDate && (
        <div
          className="calendar-selection-panel"
          id="calendar-selected-date"
        >
          <div className="calendar-selection-heading">
            <div>
              <span className="calendar-eyebrow">DAILY REVIEW</span>
              <h3>
                {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(
                  "en-US",
                  {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  },
                )}
              </h3>
              <p>
                {selectedDateTrades.length}{" "}
                {selectedDateTrades.length === 1 ? "trade" : "trades"}{" "}
                recorded
              </p>
            </div>

            <button
              type="button"
              className="calendar-close-button"
              onClick={() => {
                setSelectedDate(null)
                setSelectedTrade(null)
              }}
            >
              Close
            </button>
          </div>

          {selectedDateTrades.length === 0 ? (
            <div className="calendar-empty-day">
              <span className="calendar-empty-icon">◷</span>
              <h4>No trades on this date</h4>
              <p>
                Select another day to review its trades and performance.
              </p>
            </div>
          ) : (
            <>
              <div className="calendar-daily-summary">
                <div>
                  <span>Realized P/L</span>
                  <strong
                    className={
                      selectedDateSummary.pnl > 0
                        ? "calendar-positive"
                        : selectedDateSummary.pnl < 0
                          ? "calendar-negative"
                          : ""
                    }
                  >
                    {formatMoney(selectedDateSummary.pnl)}
                  </strong>
                </div>

                <div>
                  <span>Wins</span>
                  <strong className="calendar-positive">
                    {selectedDateSummary.wins}
                  </strong>
                </div>

                <div>
                  <span>Losses</span>
                  <strong className="calendar-negative">
                    {selectedDateSummary.losses}
                  </strong>
                </div>

                <div>
                  <span>Open</span>
                  <strong>{selectedDateSummary.open}</strong>
                </div>
              </div>

              <div className="calendar-trade-list">
                {selectedDateTrades.map((trade) => {
                  const result = resultCategory(trade.result)
                  const pnl =
                    result === "Open" ? null : calculateTradePnL(trade)

                  return (
                    <button
                      type="button"
                      className="calendar-trade-card"
                      key={trade.id}
                      onClick={() => openTrade(trade)}
                    >
                      <div className="calendar-trade-main">
                        <span className="calendar-trade-instrument">
                          {displayValue(trade.instrument)}
                        </span>
                        <span
                          className={`calendar-result-pill ${result.toLowerCase()}`}
                        >
                          {result}
                        </span>
                      </div>

                      <div className="calendar-trade-meta">
                        <span>{displayValue(trade.direction)}</span>
                        <span>{displayValue(trade.session)}</span>
                        <span>Entry: {displayValue(trade.entry)}</span>
                      </div>

                      <div className="calendar-trade-bottom">
                        <span>
                          Risk: ${Number(trade.riskAmount || 0).toFixed(2)}
                        </span>

                        <strong
                          className={
                            pnl !== null && pnl > 0
                              ? "calendar-positive"
                              : pnl !== null && pnl < 0
                                ? "calendar-negative"
                                : ""
                          }
                        >
                          {pnl === null ? "Not realized" : formatMoney(pnl)}
                        </strong>

                        <span className="calendar-view-trade">
                          View details →
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {selectedTrade && (
        <div
          className="calendar-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeTradeDetails()
            }
          }}
        >
          <div
            className="calendar-trade-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-trade-modal-title"
          >
            <header className="calendar-modal-header">
              <div>
                <span className="calendar-eyebrow">TRADE REVIEW</span>
                <h2 id="calendar-trade-modal-title">
                  {displayValue(selectedTrade.instrument)}
                  {" · "}
                  {displayValue(selectedTrade.direction)}
                </h2>
                <p>
                  {displayValue(selectedTrade.date)}
                  {" · "}
                  {displayValue(selectedTrade.session)}
                </p>
              </div>

              <button
                type="button"
                className="calendar-close-button"
                onClick={closeTradeDetails}
                aria-label="Close trade details"
              >
                ×
              </button>
            </header>

            <div className="calendar-modal-body">
              <TradeHistoryScreenshots tradeId={selectedTrade.id} />

              <DetailSection
                title="Trade Information"
                fields={[
                  ["Date", selectedTrade.date],
                  ["Instrument", selectedTrade.instrument],
                  ["Direction", selectedTrade.direction],
                  ["Session", selectedTrade.session],
                  ["Entry Price", selectedTrade.entry],
                  ["Stop Loss", selectedTrade.stopLoss],
                  ["Take Profit", selectedTrade.takeProfit],
                  ["Exit Price", selectedTrade.exitPrice],
                  ["Risk Amount", selectedTrade.riskAmount],
                  ["Result", selectedTrade.result],
                  ["Calculated P/L", formatMoney(calculateTradePnL(selectedTrade))],
                ]}
              />

              <DetailSection
                title="Market Analysis"
                fields={[
                  ["Narrative Timeframe", selectedTrade.narrativeTF],
                  ["Structure Timeframe", selectedTrade.structureTF],
                  ["Analysis Timeframe", selectedTrade.analysisTF],
                  ["Entry Timeframe", selectedTrade.entryTF],
                  ["Market Narrative", selectedTrade.narrative],
                  ["Setup", selectedTrade.setup],
                  ["Draw on Liquidity", selectedTrade.drawOnLiquidity],
                  ["Liquidity Swept", selectedTrade.liquiditySwept],
                  ["Market Structure Shift", selectedTrade.mss],
                  ["Displacement", selectedTrade.displacement],
                  ["Fair Value Gap", selectedTrade.fvg],
                  ["FVG Retest", selectedTrade.fvgRetest],
                  ["Order Block", selectedTrade.orderBlock],
                  ["Zone", selectedTrade.zone],
                  ["Invalidation", selectedTrade.invalidation],
                ]}
              />

              <DetailSection
                title="Execution & Psychology"
                fields={[
                  ["Emotion", selectedTrade.emotion],
                  ["Confidence", selectedTrade.confidence],
                  ["Followed Rules", selectedTrade.followedRules],
                  ["Mistakes", selectedTrade.mistakes],
                ]}
              />

              <DetailSection
                title="Journal Notes"
                fields={[
                  ["Lessons Learned", selectedTrade.lessons],
                  ["Additional Notes", selectedTrade.notes],
                ]}
              />
            </div>

            <footer className="calendar-modal-footer">
              <button
                type="button"
                className="calendar-secondary-button"
                onClick={closeTradeDetails}
              >
                Back to calendar
              </button>

              <button
                type="button"
                className="calendar-primary-button"
                onClick={editTrade}
              >
                Edit trade
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  )
}