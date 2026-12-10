import { useEffect, useMemo, useState } from "react"
import type { JournalTrade } from "./TradeJournal"
import {
  loadTrades,
  saveTrades,
  subscribeToTradeUpdates,
} from "./tradeStorage"
import "./TradeHistory.css"
import TradeHistoryScreenshots from "./TradeHistoryScreenshots"

type TradeHistoryProps = {
  onEditTrade: (trade: JournalTrade) => void
}

type TradeResult = "Win" | "Loss" | "Breakeven" | "Open"

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "—"
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No"
  }

  return String(value)
}

function normalize(value: unknown): string {
  return displayValue(value).toLowerCase().trim()
}

function resultCategory(value: unknown): TradeResult {
  const result = normalize(value)

  if (["win", "won", "profit", "profitable"].includes(result)) {
    return "Win"
  }

  if (["loss", "lost", "losing"].includes(result)) {
    return "Loss"
  }

  if (
    ["breakeven", "break even", "break-even", "be"].includes(result)
  ) {
    return "Breakeven"
  }

  return "Open"
}

export default function TradeHistory({
  onEditTrade,
}: TradeHistoryProps) {
  const [trades, setTrades] = useState<JournalTrade[]>([])
  const [search, setSearch] = useState("")
  const [resultFilter, setResultFilter] = useState("All")
  const [directionFilter, setDirectionFilter] = useState("All")
  const [sessionFilter, setSessionFilter] = useState("All")
  const [instrumentFilter, setInstrumentFilter] = useState("All")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [selectedTrade, setSelectedTrade] =
    useState<JournalTrade | null>(null)
  const [deleteError, setDeleteError] = useState("")

  useEffect(() => {
    const refreshTrades = () => {
      const updatedTrades = loadTrades<JournalTrade>()

      setTrades(updatedTrades)

      setSelectedTrade((current) => {
        if (!current) return null

        return (
          updatedTrades.find((trade) => trade.id === current.id) ?? null
        )
      })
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

  const instruments = useMemo(
    () =>
      Array.from(
        new Set(
          trades
            .map((trade) => trade.instrument)
            .filter(Boolean),
        ),
      ).sort(),
    [trades],
  )

  const directions = useMemo(
    () =>
      Array.from(
        new Set(
          trades
            .map((trade) => trade.direction)
            .filter(Boolean),
        ),
      ).sort(),
    [trades],
  )

  const sessions = useMemo(
    () =>
      Array.from(
        new Set(
          trades
            .map((trade) => trade.session)
            .filter(Boolean),
        ),
      ).sort(),
    [trades],
  )

  const filteredTrades = useMemo(() => {
    const query = search.toLowerCase().trim()

    return [...trades]
      .filter((trade) => {
        const searchableValues = [
          trade.instrument,
          trade.direction,
          trade.session,
          trade.date,
          trade.result,
          trade.narrative,
          trade.drawOnLiquidity,
          trade.liquiditySwept,
          trade.mss,
          trade.fvg,
          trade.orderBlock,
          trade.zone,
          trade.setup,
          trade.invalidation,
          trade.emotion,
          trade.confidence,
          trade.followedRules,
          trade.mistakes,
          trade.lessons,
          trade.notes,
        ]

        const matchesSearch =
          !query ||
          searchableValues.some((value) =>
            normalize(value).includes(query),
          )

        const matchesResult =
          resultFilter === "All" ||
          resultCategory(trade.result) === resultFilter

        const matchesDirection =
          directionFilter === "All" ||
          normalize(trade.direction) === directionFilter.toLowerCase()

        const matchesSession =
          sessionFilter === "All" ||
          normalize(trade.session) === sessionFilter.toLowerCase()

        const matchesInstrument =
          instrumentFilter === "All" ||
          normalize(trade.instrument) === instrumentFilter.toLowerCase()

        const matchesStartDate =
          !startDate || (trade.date || "") >= startDate

        const matchesEndDate =
          !endDate || (trade.date || "") <= endDate

        return (
          matchesSearch &&
          matchesResult &&
          matchesDirection &&
          matchesSession &&
          matchesInstrument &&
          matchesStartDate &&
          matchesEndDate
        )
      })
      .sort((a, b) =>
        (b.date || "").localeCompare(a.date || ""),
      )
  }, [
    trades,
    search,
    resultFilter,
    directionFilter,
    sessionFilter,
    instrumentFilter,
    startDate,
    endDate,
  ])

  function clearFilters() {
    setSearch("")
    setResultFilter("All")
    setDirectionFilter("All")
    setSessionFilter("All")
    setInstrumentFilter("All")
    setStartDate("")
    setEndDate("")
  }

  function getResultClass(result: unknown): string {
    return resultCategory(result).toLowerCase()
  }

  function editSelectedTrade() {
    if (!selectedTrade) return

    onEditTrade(selectedTrade)
    setSelectedTrade(null)
    setDeleteError("")
  }

  function deleteSelectedTrade() {
    if (!selectedTrade) return

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete this ${selectedTrade.instrument} trade from ${selectedTrade.date}?\n\nThis action cannot be undone.`,
    )

    if (!confirmed) return

    try {
      const latestTrades = loadTrades<JournalTrade>()
      const updatedTrades = latestTrades.filter(
        (trade) => trade.id !== selectedTrade.id,
      )

      if (updatedTrades.length === latestTrades.length) {
        setDeleteError(
          "This trade could not be found. Refresh the page and try again.",
        )
        return
      }

      saveTrades(updatedTrades)

      setTrades(updatedTrades)
      setSelectedTrade(null)
      setDeleteError("")
    } catch {
      setDeleteError(
        "The trade could not be deleted. Please try again.",
      )
    }
  }

  function detailSection(
    title: string,
    fields: [string, unknown][],
  ) {
    return (
      <section className="detail-section" key={title}>
        <h3>{title}</h3>

        <div className="detail-grid">
          {fields.map(([label, value]) => (
            <div className="detail-item" key={label}>
              <span>{label}</span>
              <strong>{displayValue(value)}</strong>
            </div>
          ))}
        </div>
      </section>
    )
  }

  return (
    <div className="trade-history">
      <div className="history-heading">
        <div>
          <span className="history-eyebrow">YOUR RECORDS</span>
          <h2>Trade History</h2>
          <p>Search, analyse, and review your recorded trades.</p>
        </div>

        <div className="history-count">
          <span>Total Records</span>
          <strong>{trades.length}</strong>
          <small>{filteredTrades.length} matching</small>
        </div>
      </div>

      <div className="history-toolbar">
        <div className="history-search">
          <span aria-hidden="true">⌕</span>

          <input
            type="search"
            placeholder="Search instrument, setup, notes..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search trades"
          />

          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <button
          type="button"
          className="history-clear-button"
          onClick={clearFilters}
        >
          Clear filters
        </button>
      </div>

      <div className="history-filters">
        <label>
          <span>Result</span>
          <select
            value={resultFilter}
            onChange={(event) => setResultFilter(event.target.value)}
          >
            <option value="All">All results</option>
            <option value="Win">Wins</option>
            <option value="Loss">Losses</option>
            <option value="Breakeven">Breakeven</option>
            <option value="Open">Open / Other</option>
          </select>
        </label>

        <label>
          <span>Direction</span>
          <select
            value={directionFilter}
            onChange={(event) => setDirectionFilter(event.target.value)}
          >
            <option value="All">All directions</option>
            {directions.map((direction) => (
              <option key={direction} value={direction}>
                {direction}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Session</span>
          <select
            value={sessionFilter}
            onChange={(event) => setSessionFilter(event.target.value)}
          >
            <option value="All">All sessions</option>
            {sessions.map((session) => (
              <option key={session} value={session}>
                {session}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Instrument</span>
          <select
            value={instrumentFilter}
            onChange={(event) => setInstrumentFilter(event.target.value)}
          >
            <option value="All">All instruments</option>
            {instruments.map((instrument) => (
              <option key={instrument} value={instrument}>
                {instrument}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>From date</span>
          <input
            type="date"
            value={startDate}
            max={endDate || undefined}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>

        <label>
          <span>To date</span>
          <input
            type="date"
            value={endDate}
            min={startDate || undefined}
            onChange={(event) => setEndDate(event.target.value)}
          />
        </label>
      </div>

      <div className="history-results-heading">
        <div>
          <h3>Recorded Trades</h3>
          <p>Select a trade to inspect its journal details.</p>
        </div>

        <span>
          Showing {filteredTrades.length} of {trades.length}
        </span>
      </div>

      {deleteError && !selectedTrade && (
        <div role="alert" className="history-delete-error">
          {deleteError}
        </div>
      )}

      {trades.length === 0 ? (
        <div className="history-empty">
          <div className="history-empty-icon">↗</div>
          <h3>No trades recorded yet</h3>
          <p>
            Your saved trades will appear here when you record them
            in the Trade Journal.
          </p>
        </div>
      ) : filteredTrades.length === 0 ? (
        <div className="history-empty">
          <div className="history-empty-icon">⌕</div>
          <h3>No matching trades</h3>
          <p>
            Try changing your search or filters to find your trades.
          </p>

          <button
            type="button"
            className="history-primary-button"
            onClick={clearFilters}
          >
            Reset search and filters
          </button>
        </div>
      ) : (
        <div className="history-table-wrapper">
          <table className="history-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Instrument</th>
                <th>Direction</th>
                <th>Session</th>
                <th>Entry</th>
                <th>Stop Loss</th>
                <th>Take Profit</th>
                <th>Result</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {filteredTrades.map((trade) => (
                <tr key={trade.id}>
                  <td>{displayValue(trade.date)}</td>

                  <td className="history-instrument">
                    {displayValue(trade.instrument)}
                  </td>

                  <td>{displayValue(trade.direction)}</td>
                  <td>{displayValue(trade.session)}</td>
                  <td>{displayValue(trade.entry)}</td>
                  <td>{displayValue(trade.stopLoss)}</td>
                  <td>{displayValue(trade.takeProfit)}</td>

                  <td>
                    <span
                      className={`history-result ${getResultClass(
                        trade.result,
                      )}`}
                    >
                      {displayValue(trade.result)}
                    </span>
                  </td>

                  <td>
                    <button
                      type="button"
                      className="history-view-button"
                      onClick={() => {
                        setSelectedTrade(trade)
                        setDeleteError("")
                      }}
                    >
                      View trade →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedTrade && (
        <div
          className="history-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedTrade(null)
              setDeleteError("")
            }
          }}
        >
          <div
            className="history-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-modal-title"
          >
            <div className="history-modal-header">
              <div>
                <span className="history-eyebrow">TRADE REVIEW</span>

                <h2 id="history-modal-title">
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
                className="history-modal-close"
                onClick={() => {
                  setSelectedTrade(null)
                  setDeleteError("")
                }}
                aria-label="Close trade details"
              >
                ×
              </button>
            </div>

            <div className="history-modal-body">
              {deleteError && (
                <div role="alert" className="history-delete-error">
                  {deleteError}
                </div>
              )}
               <TradeHistoryScreenshots
                tradeId={selectedTrade.id}
                />
  
              {detailSection("Trade Information", [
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
              ])}

              {detailSection("Market Analysis", [
                ["Narrative Timeframe", selectedTrade.narrativeTF],
                ["Structure Timeframe", selectedTrade.structureTF],
                ["Analysis Timeframe", selectedTrade.analysisTF],
                ["Entry Timeframe", selectedTrade.entryTF],
                ["Market Narrative", selectedTrade.narrative],
                ["Setup", selectedTrade.setup],
                ["Draw on Liquidity", selectedTrade.drawOnLiquidity],
                ["Liquidity Swept", selectedTrade.liquiditySwept],
                ["Market Structure Shift", selectedTrade.mss],
                ["Fair Value Gap", selectedTrade.fvg],
                ["Order Block", selectedTrade.orderBlock],
                ["Zone", selectedTrade.zone],
                ["Invalidation", selectedTrade.invalidation],
              ])}

              {detailSection("Execution & Psychology", [
                ["Emotion", selectedTrade.emotion],
                ["Confidence", selectedTrade.confidence],
                ["Followed Rules", selectedTrade.followedRules],
                ["Mistakes", selectedTrade.mistakes],
              ])}

              {detailSection("Journal Notes", [
                ["Lessons Learned", selectedTrade.lessons],
                ["Additional Notes", selectedTrade.notes],
              ])}
            </div>

            <div className="history-modal-footer">
              <span>
                {selectedTrade.id
                  ? `Trade ID: ${selectedTrade.id}`
                  : "Trade record"}
              </span>

              <div className="history-modal-actions">
                <button
                  type="button"
                  className="history-clear-button"
                  onClick={() => {
                    setSelectedTrade(null)
                    setDeleteError("")
                  }}
                >
                  Close details
                </button>

                <button
                  type="button"
                  className="history-primary-button"
                  onClick={editSelectedTrade}
                >
                  Edit trade
                </button>

                <button
  type="button"

className="history-primary-button delete-trade-button"
  onClick={deleteSelectedTrade}
  aria-label="Delete trade"
>
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 7h16" />
    <path d="M10 11v6M14 11v6" />
    <path d="M5 7l1 13h12l1-13" />
    <path d="M9 7V4h6v3" />
  </svg>
  <span>Delete trade</span>
</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}