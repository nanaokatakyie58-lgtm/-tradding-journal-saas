import type { CSSProperties } from "react"
import type { JournalTrade } from "./TradeJournal"

type SetupStats = {
  name: string
  trades: number
  wins: number
  losses: number
  breakeven: number
  winRate: number
  averageR: number | null
  totalR: number
  validRTrades: number
}

const colors = {
  card: "#171F1A",
  border: "#29352D",
  text: "#F0F5F0",
  muted: "#94A398",
  green: "#65D99A",
  red: "#FF7777",
  gold: "#D8B56A",
  background: "#101713",
}

const styles: Record<string, CSSProperties> = {
  section: {
    background: colors.card,
    border: `1px solid ${colors.border}`,
    borderRadius: 13,
    padding: 20,
    minWidth: 0,
    boxSizing: "border-box",
  },
  heading: {
    color: colors.text,
    fontSize: 16,
    fontWeight: 750,
    margin: "0 0 7px",
  },
  subtitle: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 1.7,
    marginBottom: 20,
  },
  summaryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 145px), 1fr))",
    gap: 12,
    marginBottom: 22,
  },
  summaryCard: {
    background: colors.background,
    border: `1px solid ${colors.border}`,
    borderRadius: 10,
    padding: 14,
    minWidth: 0,
  },
  summaryLabel: {
    color: colors.muted,
    fontSize: 11,
    marginBottom: 9,
  },
  summaryValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: 750,
    overflowWrap: "anywhere",
  },
  tableWrapper: {
    overflowX: "auto",
    width: "100%",
  },
  table: {
    width: "100%",
    minWidth: 690,
    borderCollapse: "collapse",
    fontSize: 12,
  },
  th: {
    color: colors.muted,
    textAlign: "left",
    fontWeight: 500,
    padding: "12px 10px",
    borderBottom: `1px solid ${colors.border}`,
    whiteSpace: "nowrap",
  },
  td: {
    color: colors.text,
    padding: "14px 10px",
    borderBottom: `1px solid ${colors.border}`,
    whiteSpace: "nowrap",
  },
  badge: {
    display: "inline-block",
    padding: "5px 8px",
    borderRadius: 6,
    border: `1px solid ${colors.border}`,
    fontSize: 11,
  },
  empty: {
    textAlign: "center",
    padding: "35px 15px",
    color: colors.muted,
    fontSize: 12,
    lineHeight: 1.8,
  },
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null
  }

  const result = Number(value)

  return Number.isFinite(result) ? result : null
}

function getOutcome(trade: JournalTrade) {
  const result = String(trade.result ?? "").trim().toLowerCase()

  if (["win", "won"].includes(result)) return "Win"
  if (["loss", "lost"].includes(result)) return "Loss"

  if (
    ["breakeven", "break even", "break-even", "be"].includes(result)
  ) {
    return "Breakeven"
  }

  return "Open"
}

function getRealizedR(trade: JournalTrade): number | null {
  if (getOutcome(trade) === "Open") return null

  const entry = toNumber(trade.entry)
  const stop = toNumber(trade.stopLoss)
  const exit = toNumber(trade.exitPrice)

  if (entry === null || stop === null || exit === null) {
    return null
  }

  const initialRisk = Math.abs(entry - stop)

  if (initialRisk === 0) return null

  const direction = String(trade.direction ?? "")
    .trim()
    .toLowerCase()

  let movement: number

  if (["buy", "long", "bullish"].includes(direction)) {
    movement = exit - entry
  } else if (["sell", "short", "bearish"].includes(direction)) {
    movement = entry - exit
  } else {
    return null
  }

  return movement / initialRisk
}

function calculateSetupStats(
  trades: JournalTrade[],
): SetupStats[] {
  const groups = new Map<string, JournalTrade[]>()

  for (const trade of trades) {
    const name = String(trade.setup ?? "").trim() || "Unspecified setup"

    const existing = groups.get(name) ?? []
    existing.push(trade)
    groups.set(name, existing)
  }

  return Array.from(groups.entries())
    .map(([name, group]) => {
      const closed = group.filter(
        (trade) => getOutcome(trade) !== "Open",
      )

      const wins = closed.filter(
        (trade) => getOutcome(trade) === "Win",
      ).length

      const losses = closed.filter(
        (trade) => getOutcome(trade) === "Loss",
      ).length

      const breakeven = closed.filter(
        (trade) => getOutcome(trade) === "Breakeven",
      ).length

      const realizedValues = closed
        .map(getRealizedR)
        .filter((value): value is number => value !== null)

      const totalR = realizedValues.reduce(
        (sum, value) => sum + value,
        0,
      )

      return {
        name,
        trades: closed.length,
        wins,
        losses,
        breakeven,
        winRate:
          closed.length > 0
            ? (wins / closed.length) * 100
            : 0,
        averageR:
          realizedValues.length > 0
            ? totalR / realizedValues.length
            : null,
        totalR,
        validRTrades: realizedValues.length,
      }
    })
    .filter((setup) => setup.trades > 0)
    .sort((a, b) => {
      if (a.averageR === null && b.averageR !== null) return 1
      if (a.averageR !== null && b.averageR === null) return -1

      return (b.averageR ?? -Infinity) -
        (a.averageR ?? -Infinity)
    })
}

function formatR(value: number | null): string {
  if (value === null) return "—"

  return `${value > 0 ? "+" : ""}${value.toFixed(2)}R`
}

export default function SetupPerformanceRanking({
  trades,
}: {
  trades: JournalTrade[]
}) {
  const setups = calculateSetupStats(trades)

  const eligibleSetups = setups.filter(
    (setup) =>
      setup.name !== "Unspecified setup" &&
      setup.averageR !== null,
  )

  const bestSetup = eligibleSetups[0]

  const profitableSetups = eligibleSetups.filter(
    (setup) => setup.averageR !== null && setup.averageR > 0,
  ).length

  const totalClosed = setups.reduce(
    (sum, setup) => sum + setup.trades,
    0,
  )

  return (
    <section style={styles.section}>
      <h2 style={styles.heading}>Setup Performance Ranking</h2>

      <div style={styles.subtitle}>
        Compare your recorded setups by realized R, win rate and sample
        size. Open trades are excluded. Only trades with complete
        entry, stop-loss, exit price and direction data contribute to
        realized R.
      </div>

      <div style={styles.summaryGrid}>
        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Setups Recorded</div>
          <div style={styles.summaryValue}>{setups.length}</div>
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Closed Trades</div>
          <div style={styles.summaryValue}>{totalClosed}</div>
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Best Recorded Setup</div>
          <div
            style={{
              ...styles.summaryValue,
              fontSize: 16,
              color: bestSetup ? colors.green : colors.muted,
            }}
          >
            {bestSetup?.name ?? "Not enough data"}
          </div>
          {bestSetup && (
            <div
              style={{
                color: colors.muted,
                fontSize: 11,
                marginTop: 6,
              }}
            >
              {formatR(bestSetup.averageR)} average
            </div>
          )}
        </div>

        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Positive Average R</div>
          <div
            style={{
              ...styles.summaryValue,
              color: colors.green,
            }}
          >
            {profitableSetups}
          </div>
          <div
            style={{
              color: colors.muted,
              fontSize: 11,
              marginTop: 6,
            }}
          >
            Setups with valid positive average R
          </div>
        </div>
      </div>

      {setups.length === 0 ? (
        <div style={styles.empty}>
          No closed trades have been recorded yet.
          <br />
          Record a setup and its outcome to begin comparing performance.
        </div>
      ) : (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Rank</th>
                <th style={styles.th}>Setup</th>
                <th style={styles.th}>Closed Trades</th>
                <th style={styles.th}>Win Rate</th>
                <th style={styles.th}>Average Realized R</th>
                <th style={styles.th}>Total Realized R</th>
                <th style={styles.th}>Wins / Losses / BE</th>
                <th style={styles.th}>R Sample</th>
              </tr>
            </thead>

            <tbody>
              {setups.map((setup, index) => (
                <tr key={setup.name}>
                  <td style={styles.td}>
                    <span
                      style={{
                        ...styles.badge,
                        color:
                          index === 0 && setup.averageR !== null
                            ? colors.gold
                            : colors.muted,
                      }}
                    >
                      #{index + 1}
                    </span>
                  </td>

                  <td
                    style={{
                      ...styles.td,
                      fontWeight: 650,
                    }}
                  >
                    {setup.name}
                  </td>

                  <td style={styles.td}>{setup.trades}</td>

                  <td
                    style={{
                      ...styles.td,
                      color:
                        setup.winRate >= 50
                          ? colors.green
                          : colors.red,
                    }}
                  >
                    {setup.winRate.toFixed(1)}%
                  </td>

                  <td
                    style={{
                      ...styles.td,
                      fontWeight: 700,
                      color:
                        setup.averageR === null
                          ? colors.muted
                          : setup.averageR > 0
                            ? colors.green
                            : setup.averageR < 0
                              ? colors.red
                              : colors.gold,
                    }}
                  >
                    {formatR(setup.averageR)}
                  </td>

                  <td
                    style={{
                      ...styles.td,
                      color:
                        setup.totalR > 0
                          ? colors.green
                          : setup.totalR < 0
                            ? colors.red
                            : colors.text,
                    }}
                  >
                    {setup.validRTrades > 0
                      ? formatR(setup.totalR)
                      : "—"}
                  </td>

                  <td style={styles.td}>
                    {setup.wins} / {setup.losses} / {setup.breakeven}
                  </td>

                  <td style={styles.td}>
                    {setup.validRTrades}/{setup.trades}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div
        style={{
          ...styles.subtitle,
          marginTop: 18,
          marginBottom: 0,
        }}
      >
        Ranking uses average realized R, not win rate. A small sample
        can produce misleading results, so treat early rankings as
        provisional. Realized R is calculated from price movement and
        initial entry-to-stop distance; fees, slippage and partial
        position exits are not included.
      </div>
    </section>
  )
}