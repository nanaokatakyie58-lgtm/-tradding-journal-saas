import { useMemo } from "react"
import type { CSSProperties } from "react"
import type { JournalTrade } from "./TradeJournal"

type Props = {
  trades: JournalTrade[]
}

type RTrade = {
  id: string
  date: string
  instrument: string
  direction: string
  result: string
  realizedR: number
  cumulativeR: number
  peakR: number
  drawdownR: number
}

const colors = {
  background: "#101713",
  card: "#17211B",
  border: "#29382E",
  text: "#F0F5F1",
  muted: "#91A397",
  green: "#58D68D",
  red: "#FF7777",
  gold: "#D8B56A",
  grid: "#2A382F",
}

const panel: CSSProperties = {
  background: colors.card,
  border: `1px solid ${colors.border}`,
  borderRadius: 16,
  padding: 20,
  minWidth: 0,
}

function getNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null
  }

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

function getRealizedR(trade: JournalTrade): number | null {
  const entry = getNumber(trade.entry)
  const stopLoss = getNumber(trade.stopLoss)
  const exitPrice = getNumber(trade.exitPrice)

  if (entry === null || stopLoss === null || exitPrice === null) {
    return null
  }

  const risk = Math.abs(entry - stopLoss)

  if (risk === 0) {
    return null
  }

  const direction = String(trade.direction).toLowerCase().trim()

  const isBuy = [
    "buy",
    "long",
    "bullish",
  ].includes(direction)

  const isSell = [
    "sell",
    "short",
    "bearish",
  ].includes(direction)

  if (!isBuy && !isSell) {
    return null
  }

  const movement = isBuy
    ? exitPrice - entry
    : entry - exitPrice

  return movement / risk
}

function getClosedResult(result: string): string {
  const normalized = result.toLowerCase().trim()

  if (normalized === "win" || normalized === "won") {
    return "Win"
  }

  if (normalized === "loss" || normalized === "lost") {
    return "Loss"
  }

  if (
    normalized === "breakeven" ||
    normalized === "break-even" ||
    normalized === "break even"
  ) {
    return "Breakeven"
  }

  return "Open"
}

function formatR(value: number): string {
  const rounded = Math.abs(value) < 0.005 ? 0 : value

  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(2)}R`
}

function formatDate(date: string): string {
  if (!date) return "Unknown date"

  const parsed = new Date(`${date.slice(0, 10)}T12:00:00`)

  if (Number.isNaN(parsed.getTime())) {
    return date
  }

  return parsed.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "2-digit",
  })
}

function Metric({
  label,
  value,
  detail,
  tone,
}: {
  label: string
  value: string
  detail: string
  tone?: string
}) {
  return (
    <div
      style={{
        ...panel,
        padding: 16,
      }}
    >
      <div
        style={{
          fontSize: 12,
          color: colors.muted,
          marginBottom: 12,
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontSize: 26,
          fontWeight: 750,
          letterSpacing: -0.8,
          color: tone || colors.text,
          overflowWrap: "anywhere",
        }}
      >
        {value}
      </div>

      <div
        style={{
          fontSize: 12,
          color: colors.muted,
          marginTop: 8,
          lineHeight: 1.5,
        }}
      >
        {detail}
      </div>
    </div>
  )
}

function EquityChart({
  trades,
}: {
  trades: RTrade[]
}) {
  const width = 900
  const height = 300

  const padding = {
    top: 24,
    right: 24,
    bottom: 40,
    left: 55,
  }

  const plotWidth = width - padding.left - padding.right
  const plotHeight = height - padding.top - padding.bottom

  const values = [
    0,
    ...trades.map((trade) => trade.cumulativeR),
  ]

  const minimum = Math.min(...values)
  const maximum = Math.max(...values)

  const range = maximum - minimum
  const extra = range === 0 ? 1 : range * 0.15

  const minY = minimum - extra
  const maxY = maximum + extra

  const yRange = maxY - minY || 1

  const xPosition = (index: number) => {
    if (trades.length === 0) {
      return padding.left
    }

    return (
      padding.left +
      (index / trades.length) * plotWidth
    )
  }

  const yPosition = (value: number) => {
    return (
      padding.top +
      ((maxY - value) / yRange) * plotHeight
    )
  }

  const points = [
    {
      x: xPosition(0),
      y: yPosition(0),
    },
    ...trades.map((trade, index) => ({
      x: xPosition(index + 1),
      y: yPosition(trade.cumulativeR),
    })),
  ]

  const linePoints = points
    .map((point) => `${point.x},${point.y}`)
    .join(" ")

  const zeroY = yPosition(0)

  const areaPoints = [
    `${points[0].x},${zeroY}`,
    ...points.map((point) => `${point.x},${point.y}`),
    `${points[points.length - 1].x},${zeroY}`,
  ].join(" ")

  const tickValues = Array.from(
    { length: 5 },
    (_, index) => maxY - (yRange * index) / 4,
  )

  return (
    <div
      style={{
        width: "100%",
        overflowX: "auto",
      }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Cumulative realized R equity curve"
        style={{
          display: "block",
          width: "100%",
          minWidth: 420,
          height: "auto",
        }}
      >
        {tickValues.map((value, index) => {
          const y = yPosition(value)

          return (
            <g key={index}>
              <line
                x1={padding.left}
                y1={y}
                x2={width - padding.right}
                y2={y}
                stroke={colors.grid}
                strokeDasharray="4 5"
              />

              <text
                x={padding.left - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill={colors.muted}
              >
                {value.toFixed(1)}R
              </text>
            </g>
          )
        })}

        <line
          x1={padding.left}
          y1={zeroY}
          x2={width - padding.right}
          y2={zeroY}
          stroke={colors.muted}
          strokeDasharray="5 5"
          opacity={0.8}
        />

        {trades.length > 0 && (
          <polygon
            points={areaPoints}
            fill={colors.green}
            opacity={0.08}
          />
        )}

        {trades.length > 0 && (
          <polyline
            points={linePoints}
            fill="none"
            stroke={
              trades[trades.length - 1].cumulativeR >= 0
                ? colors.green
                : colors.red
            }
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {points.map((point, index) => {
          if (index === 0) return null

          const trade = trades[index - 1]

          return (
            <g key={trade.id}>
              <circle
                cx={point.x}
                cy={point.y}
                r="4"
                fill={
                  trade.realizedR >= 0
                    ? colors.green
                    : colors.red
                }
                stroke={colors.card}
                strokeWidth="2"
              >
                <title>
                  {`${trade.instrument} | ${formatDate(trade.date)} | ${formatR(trade.realizedR)} | Cumulative: ${formatR(trade.cumulativeR)}`}
                </title>
              </circle>
            </g>
          )
        })}

        <text
          x={padding.left}
          y={height - 12}
          fill={colors.muted}
          fontSize="11"
        >
          Start
        </text>

        <text
          x={width - padding.right}
          y={height - 12}
          fill={colors.muted}
          fontSize="11"
          textAnchor="end"
        >
          {trades.length} trades
        </text>
      </svg>
    </div>
  )
}

export default function EquityCurve({
  trades,
}: Props) {
  const analysis = useMemo(() => {
    const chronological = [...trades]
      .filter((trade) => {
        const result = getClosedResult(trade.result)

        return result !== "Open"
      })
      .sort((a, b) => {
        const dateComparison = a.date.localeCompare(b.date)

        if (dateComparison !== 0) {
          return dateComparison
        }

        return a.id.localeCompare(b.id)
      })

    let cumulativeR = 0
    let peakR = 0
    let maximumDrawdownR = 0

    const validTrades: RTrade[] = []
    let excludedTrades = 0

    for (const trade of chronological) {
      const realizedR = getRealizedR(trade)

      if (realizedR === null) {
        excludedTrades++
        continue
      }

      cumulativeR += realizedR
      peakR = Math.max(peakR, cumulativeR)

      const drawdownR = peakR - cumulativeR

      maximumDrawdownR = Math.max(
        maximumDrawdownR,
        drawdownR,
      )

      validTrades.push({
        id: trade.id,
        date: trade.date,
        instrument: trade.instrument,
        direction: trade.direction,
        result: getClosedResult(trade.result),
        realizedR,
        cumulativeR,
        peakR,
        drawdownR,
      })
    }

    const positiveTrades = validTrades.filter(
      (trade) => trade.realizedR > 0,
    )

    const negativeTrades = validTrades.filter(
      (trade) => trade.realizedR < 0,
    )

    const breakevenTrades = validTrades.filter(
      (trade) => Math.abs(trade.realizedR) < 0.000001,
    )

    const averageR =
      validTrades.length > 0
        ? validTrades.reduce(
            (sum, trade) => sum + trade.realizedR,
            0,
          ) / validTrades.length
        : 0

    const bestTrade =
      validTrades.length > 0
        ? [...validTrades].sort(
            (a, b) => b.realizedR - a.realizedR,
          )[0]
        : null

    const worstTrade =
      validTrades.length > 0
        ? [...validTrades].sort(
            (a, b) => a.realizedR - b.realizedR,
          )[0]
        : null

    const currentDrawdownR =
      validTrades.length > 0
        ? validTrades[validTrades.length - 1].drawdownR
        : 0

    return {
      validTrades,
      excludedTrades,
      positiveTrades,
      negativeTrades,
      breakevenTrades,
      cumulativeR,
      averageR,
      bestTrade,
      worstTrade,
      maximumDrawdownR,
      currentDrawdownR,
    }
  }, [trades])

  const {
    validTrades,
    excludedTrades,
    positiveTrades,
    negativeTrades,
    breakevenTrades,
    cumulativeR,
    averageR,
    bestTrade,
    worstTrade,
    maximumDrawdownR,
    currentDrawdownR,
  } = analysis

  const closedCount =
    positiveTrades.length +
    negativeTrades.length +
    breakevenTrades.length

  const realizedWinRate =
    closedCount > 0
      ? (positiveTrades.length / closedCount) * 100
      : 0

  return (
    <section
      style={{
        color: colors.text,
        display: "grid",
        gap: 20,
        minWidth: 0,
        fontFamily: "inherit",
      }}
    >
      <div>
        <div
          style={{
            color: colors.gold,
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1.8,
            textTransform: "uppercase",
            marginBottom: 8,
          }}
        >
          Performance Analysis
        </div>

        <h2
          style={{
            fontSize: 23,
            margin: "0 0 8px",
            fontWeight: 750,
            letterSpacing: -0.5,
          }}
        >
          Equity Curve & Drawdown
        </h2>

        <p
          style={{
            fontSize: 13,
            color: colors.muted,
            margin: 0,
            lineHeight: 1.7,
          }}
        >
          Track cumulative realized R, identify drawdowns,
          and understand how your results develop over time.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(165px, 1fr))",
          gap: 12,
        }}
      >
        <Metric
          label="Cumulative Realized R"
          value={formatR(cumulativeR)}
          detail="Combined realized R across eligible closed trades."
          tone={
            cumulativeR > 0
              ? colors.green
              : cumulativeR < 0
                ? colors.red
                : colors.text
          }
        />

        <Metric
          label="Maximum Drawdown"
          value={`${maximumDrawdownR.toFixed(2)}R`}
          detail="Largest peak-to-trough decline in cumulative R."
          tone={
            maximumDrawdownR > 0
              ? colors.red
              : colors.text
          }
        />

        <Metric
          label="Current Drawdown"
          value={`${currentDrawdownR.toFixed(2)}R`}
          detail="Distance below the latest cumulative R peak."
          tone={
            currentDrawdownR > 0
              ? colors.red
              : colors.green
          }
        />

        <Metric
          label="Average Realized R"
          value={formatR(averageR)}
          detail="Average realized R per eligible closed trade."
          tone={
            averageR > 0
              ? colors.green
              : averageR < 0
                ? colors.red
                : colors.text
          }
        />

        <Metric
          label="Realized Win Rate"
          value={`${realizedWinRate.toFixed(1)}%`}
          detail="Positive-R trades divided by eligible closed trades."
        />

        <Metric
          label="Trades Analyzed"
          value={String(validTrades.length)}
          detail={`${excludedTrades} closed trade(s) excluded because realized R could not be calculated.`}
        />
      </div>

      <div style={panel}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div>
            <h3
              style={{
                fontSize: 16,
                margin: "0 0 6px",
              }}
            >
              Cumulative R Curve
            </h3>

            <p
              style={{
                fontSize: 12,
                color: colors.muted,
                margin: 0,
              }}
            >
              Closed trades in chronological order
            </p>
          </div>

          <div
            style={{
              fontSize: 12,
              color: colors.muted,
            }}
          >
            <span
              style={{
                color: colors.green,
                marginRight: 12,
              }}
            >
              ● Positive R
            </span>

            <span style={{ color: colors.red }}>
              ● Negative R
            </span>
          </div>
        </div>

        {validTrades.length > 0 ? (
          <EquityChart trades={validTrades} />
        ) : (
          <div
            style={{
              padding: "45px 15px",
              textAlign: "center",
              color: colors.muted,
              lineHeight: 1.8,
            }}
          >
            <div style={{ fontSize: 16, marginBottom: 8 }}>
              No realized R data yet
            </div>

            <div style={{ fontSize: 13 }}>
              Record a closed trade with a valid direction,
              entry, stop-loss, and exit price to begin building
              your equity curve.
            </div>
          </div>
        )}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 16,
        }}
      >
        <div style={panel}>
          <div
            style={{
              color: colors.muted,
              fontSize: 12,
              marginBottom: 10,
            }}
          >
            BEST TRADE
          </div>

          {bestTrade ? (
            <>
              <div
                style={{
                  fontSize: 25,
                  fontWeight: 750,
                  color: colors.green,
                  marginBottom: 10,
                }}
              >
                {formatR(bestTrade.realizedR)}
              </div>

              <div style={{ fontSize: 14, fontWeight: 650 }}>
                {bestTrade.instrument}
              </div>

              <div
                style={{
                  fontSize: 12,
                  color: colors.muted,
                  marginTop: 6,
                }}
              >
                {formatDate(bestTrade.date)} · {bestTrade.direction}
              </div>
            </>
          ) : (
            <div style={{ color: colors.muted, fontSize: 13 }}>
              No eligible trades yet.
            </div>
          )}
        </div>

        <div style={panel}>
          <div
            style={{
              color: colors.muted,
              fontSize: 12,
              marginBottom: 10,
            }}
          >
            WORST TRADE
          </div>

          {worstTrade ? (
            <>
              <div
                style={{
                  fontSize: 25,
                  fontWeight: 750,
                  color:
                    worstTrade.realizedR < 0
                      ? colors.red
                      : colors.text,
                  marginBottom: 10,
                }}
              >
                {formatR(worstTrade.realizedR)}
              </div>

              <div style={{ fontSize: 14, fontWeight: 650 }}>
                {worstTrade.instrument}
              </div>

              <div
                style={{
                  fontSize: 12,
                  color: colors.muted,
                  marginTop: 6,
                }}
              >
                {formatDate(worstTrade.date)} · {worstTrade.direction}
              </div>
            </>
          ) : (
            <div style={{ color: colors.muted, fontSize: 13 }}>
              No eligible trades yet.
            </div>
          )}
        </div>
      </div>

      <div style={panel}>
        <div style={{ marginBottom: 18 }}>
          <h3
            style={{
              fontSize: 16,
              margin: "0 0 6px",
            }}
          >
            Trade-by-Trade History
          </h3>

          <p
            style={{
              fontSize: 12,
              color: colors.muted,
              margin: 0,
              lineHeight: 1.6,
            }}
          >
            Review each trade's realized R, cumulative result,
            and drawdown contribution.
          </p>
        </div>

        {validTrades.length > 0 ? (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                minWidth: 620,
                borderCollapse: "collapse",
                textAlign: "left",
                fontSize: 12,
              }}
            >
              <thead>
                <tr>
                  {[
                    "Date",
                    "Instrument",
                    "Outcome",
                    "Realized R",
                    "Cumulative R",
                    "Drawdown",
                  ].map((heading) => (
                    <th
                      key={heading}
                      style={{
                        color: colors.muted,
                        fontWeight: 600,
                        padding: "12px 10px",
                        borderBottom: `1px solid ${colors.border}`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {[...validTrades].reverse().map((trade) => (
                  <tr key={trade.id}>
                    <td
                      style={{
                        padding: "13px 10px",
                        borderBottom: `1px solid ${colors.border}`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatDate(trade.date)}
                    </td>

                    <td
                      style={{
                        padding: "13px 10px",
                        borderBottom: `1px solid ${colors.border}`,
                        fontWeight: 650,
                      }}
                    >
                      {trade.instrument || "Unknown"}
                    </td>

                    <td
                      style={{
                        padding: "13px 10px",
                        borderBottom: `1px solid ${colors.border}`,
                        color:
                          trade.realizedR > 0
                            ? colors.green
                            : trade.realizedR < 0
                              ? colors.red
                              : colors.muted,
                      }}
                    >
                      {trade.result}
                    </td>

                    <td
                      style={{
                        padding: "13px 10px",
                        borderBottom: `1px solid ${colors.border}`,
                        color:
                          trade.realizedR > 0
                            ? colors.green
                            : trade.realizedR < 0
                              ? colors.red
                              : colors.text,
                        fontWeight: 700,
                      }}
                    >
                      {formatR(trade.realizedR)}
                    </td>

                    <td
                      style={{
                        padding: "13px 10px",
                        borderBottom: `1px solid ${colors.border}`,
                        fontWeight: 650,
                      }}
                    >
                      {formatR(trade.cumulativeR)}
                    </td>

                    <td
                      style={{
                        padding: "13px 10px",
                        borderBottom: `1px solid ${colors.border}`,
                        color:
                          trade.drawdownR > 0
                            ? colors.red
                            : colors.muted,
                      }}
                    >
                      {trade.drawdownR.toFixed(2)}R
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p
            style={{
              color: colors.muted,
              fontSize: 13,
              lineHeight: 1.7,
            }}
          >
            Your trade history will appear here once eligible
            closed trades are available.
          </p>
        )}
      </div>

      <div
        style={{
          ...panel,
          borderColor: "#51452A",
          background: "#211F17",
        }}
      >
        <div
          style={{
            color: colors.gold,
            fontSize: 13,
            fontWeight: 750,
            marginBottom: 8,
          }}
        >
          Important calculation notes
        </div>

        <ul
          style={{
            color: "#C6C6B4",
            fontSize: 12,
            lineHeight: 1.9,
            paddingLeft: 18,
            margin: 0,
          }}
        >
          <li>
            Open trades are excluded from realized performance.
          </li>

          <li>
            Trades without a valid direction, entry, stop-loss,
            exit price, or nonzero risk distance are excluded.
          </li>

          <li>
            Realized R is calculated from price movement relative
            to the original entry-to-stop distance.
          </li>

          <li>
            Fees, commissions, slippage, partial exits, and
            changes to stop-loss during the trade are not included.
          </li>

          <li>
            Drawdown is measured in R from the previous peak,
            not as a percentage of account equity.
          </li>
        </ul>
      </div>
    </section>
  )
}