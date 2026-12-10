import { useEffect, useMemo, useState } from "react"
import type { JournalTrade } from "./TradeJournal"
import {
  loadTrades,
  subscribeToTradeUpdates,
} from "./tradeStorage"

type ClosedResult = "Win" | "Loss" | "Breakeven"

type AnalyzedTrade = {
  trade: JournalTrade
  result: ClosedResult
  riskAmount: number
  realizedR: number | null
  realizedPnL: number | null
}

const money = (value: number) =>
  `${value < 0 ? "-$" : "$"}${Math.abs(value).toFixed(2)}`

const signedR = (value: number) =>
  `${value > 0 ? "+" : ""}${value.toFixed(2)}R`

const percentage = (value: number) => `${value.toFixed(1)}%`

const getResult = (value: unknown): ClosedResult | null => {
  const result = String(value ?? "").toLowerCase().trim()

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

  return null
}

const getRealizedR = (trade: JournalTrade): number | null => {
  if (
    trade.exitPrice === null ||
    trade.exitPrice === undefined ||
    String(trade.exitPrice).trim() === ""
  ) {
    return null
  }

  const entry = Number(trade.entry)
  const stopLoss = Number(trade.stopLoss)
  const exit = Number(trade.exitPrice)

  if (
    !Number.isFinite(entry) ||
    !Number.isFinite(stopLoss) ||
    !Number.isFinite(exit) ||
    entry <= 0 ||
    stopLoss <= 0
  ) {
    return null
  }

  const riskDistance = Math.abs(entry - stopLoss)

  if (riskDistance <= 0) return null

  const direction = String(trade.direction).toUpperCase()

  let movement: number

  if (direction === "BUY") {
    movement = exit - entry
  } else if (direction === "SELL") {
    movement = entry - exit
  } else {
    return null
  }

  const realizedR = movement / riskDistance

  return Number.isFinite(realizedR) ? realizedR : null
}

const analyzeTrade = (
  trade: JournalTrade,
): AnalyzedTrade | null => {
  const result = getResult(trade.result)

  if (!result) return null

  const rawRisk = Number(trade.riskAmount)
  const riskAmount =
    Number.isFinite(rawRisk) && rawRisk >= 0 ? rawRisk : 0

  const realizedR = getRealizedR(trade)

  const realizedPnL =
    realizedR !== null && riskAmount > 0
      ? realizedR * riskAmount
      : null

  return {
    trade,
    result,
    riskAmount,
    realizedR,
    realizedPnL,
  }
}

function MetricCard({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string
  value: string
  detail: string
  tone?: "default" | "positive" | "negative" | "warning"
}) {
  return (
    <article className={`risk-metric risk-tone-${tone}`}>
      <span className="risk-metric-label">{label}</span>
      <strong className="risk-metric-value">{value}</strong>
      <span className="risk-metric-detail">{detail}</span>
    </article>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="risk-section">
      <div className="risk-section-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

export default function RiskAnalysis() {
  const [trades, setTrades] = useState<JournalTrade[]>(() =>
    loadTrades<JournalTrade>(),
  )

  useEffect(() => {
    const refresh = () => setTrades(loadTrades<JournalTrade>())

    const unsubscribe = subscribeToTradeUpdates(refresh)
    window.addEventListener("storage", refresh)
    window.addEventListener("focus", refresh)

    refresh()

    return () => {
      unsubscribe()
      window.removeEventListener("storage", refresh)
      window.removeEventListener("focus", refresh)
    }
  }, [])

  const analysis = useMemo(() => {
    const analyzed = trades
      .map(analyzeTrade)
      .filter((trade): trade is AnalyzedTrade => trade !== null)
      .sort((a, b) => {
        const dateOrder = String(a.trade.date ?? "").localeCompare(
          String(b.trade.date ?? ""),
        )

        if (dateOrder !== 0) return dateOrder

        return String(a.trade.id).localeCompare(String(b.trade.id))
      })

    const wins = analyzed.filter((trade) => trade.result === "Win")
    const losses = analyzed.filter((trade) => trade.result === "Loss")
    const breakevens = analyzed.filter(
      (trade) => trade.result === "Breakeven",
    )

    const decisiveTrades = wins.length + losses.length

    const winRate =
      decisiveTrades > 0 ? (wins.length / decisiveTrades) * 100 : 0

    const realizedTrades = analyzed.filter(
      (
        trade,
      ): trade is AnalyzedTrade & {
        realizedR: number
        realizedPnL: number
      } =>
        trade.realizedR !== null && trade.realizedPnL !== null,
    )

    const totalRealizedR = realizedTrades.reduce(
      (sum, trade) => sum + trade.realizedR,
      0,
    )

    const totalRealizedPnL = realizedTrades.reduce(
      (sum, trade) => sum + trade.realizedPnL,
      0,
    )

    const averageR =
      realizedTrades.length > 0
        ? totalRealizedR / realizedTrades.length
        : 0

    let equity = 0
    let peak = 0
    let maxDrawdown = 0
    let currentDrawdown = 0

    const curve = realizedTrades.map((trade) => {
      equity += trade.realizedR
      peak = Math.max(peak, equity)

      const drawdown = peak - equity
      maxDrawdown = Math.max(maxDrawdown, drawdown)
      currentDrawdown = drawdown

      return {
        id: trade.trade.id,
        date: trade.trade.date,
        instrument: trade.trade.instrument,
        realizedR: trade.realizedR,
        cumulativeR: equity,
        drawdown,
      }
    })

    let longestLosingStreak = 0
    let currentLosingStreak = 0
    let runningStreak = 0

    for (const trade of analyzed) {
      if (trade.result === "Loss") {
        runningStreak += 1
        longestLosingStreak = Math.max(
          longestLosingStreak,
          runningStreak,
        )
      } else {
        runningStreak = 0
      }
    }

    for (let index = analyzed.length - 1; index >= 0; index -= 1) {
      if (analyzed[index].result === "Loss") {
        currentLosingStreak += 1
      } else {
        break
      }
    }

    const riskValues = analyzed
      .map((trade) => trade.riskAmount)
      .filter((risk) => risk > 0)

    const averageRisk =
      riskValues.length > 0
        ? riskValues.reduce((sum, risk) => sum + risk, 0) /
          riskValues.length
        : 0

    const riskVariance =
      riskValues.length > 0
        ? riskValues.reduce(
            (sum, risk) => sum + (risk - averageRisk) ** 2,
            0,
          ) / riskValues.length
        : 0

    const riskDeviation = Math.sqrt(riskVariance)

    const riskVariation =
      averageRisk > 0 ? (riskDeviation / averageRisk) * 100 : 0

    const disciplineGroups = [
      {
        label: "Followed rules",
        key: "Yes",
      },
      {
        label: "Partially followed",
        key: "Partially",
      },
      {
        label: "Broke rules",
        key: "No",
      },
    ].map((group) => {
      const groupTrades = analyzed.filter(
        (trade) => trade.trade.followedRules === group.key,
      )

      const groupWins = groupTrades.filter(
        (trade) => trade.result === "Win",
      ).length

      const groupLosses = groupTrades.filter(
        (trade) => trade.result === "Loss",
      ).length

      const groupDecisive = groupWins + groupLosses

      const groupWinRate =
        groupDecisive > 0
          ? (groupWins / groupDecisive) * 100
          : null

      const groupRealized = groupTrades.filter(
        (trade) => trade.realizedR !== null,
      )

      const groupAverageR =
        groupRealized.length > 0
          ? groupRealized.reduce(
              (sum, trade) => sum + (trade.realizedR ?? 0),
              0,
            ) / groupRealized.length
          : null

      return {
        ...group,
        count: groupTrades.length,
        wins: groupWins,
        losses: groupLosses,
        winRate: groupWinRate,
        averageR: groupAverageR,
      }
    })

    const ruleRecordedTrades = analyzed.filter((trade) =>
      ["Yes", "Partially", "No"].includes(
        String(trade.trade.followedRules),
      ),
    )

    const ruleCompliance =
      ruleRecordedTrades.length > 0
        ? (ruleRecordedTrades.filter(
            (trade) => trade.trade.followedRules === "Yes",
          ).length /
            ruleRecordedTrades.length) *
          100
        : null

    const recoveryNeeded =
      currentDrawdown > 0
        ? currentDrawdown
        : 0

    const hasUnmeasurableOutcomes = analyzed.some(
      (trade) => trade.realizedR === null,
    )

    return {
      analyzed,
      wins,
      losses,
      breakevens,
      decisiveTrades,
      winRate,
      realizedTrades,
      totalRealizedR,
      totalRealizedPnL,
      averageR,
      maxDrawdown,
      currentDrawdown,
      curve,
      longestLosingStreak,
      currentLosingStreak,
      averageRisk,
      riskVariation,
      disciplineGroups,
      ruleCompliance,
      recoveryNeeded,
      hasUnmeasurableOutcomes,
    }
  }, [trades])

  const hasTrades = analysis.analyzed.length > 0

  return (
    <div className="risk-analysis">
      <style>{`
        .risk-analysis {
          color: var(--text, inherit);
          display: grid;
          gap: 24px;
          padding-bottom: 24px;
        }

        .risk-intro {
          padding: 24px;
          border: 1px solid var(--border, #26342f);
          border-radius: 18px;
          background: var(--panel, #111a17);
        }

        .risk-intro-label {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 11px;
          letter-spacing: 1.5px;
          font-weight: 800;
          color: #42d6a4;
        }

        .risk-intro h2 {
          margin: 12px 0 8px;
          font-size: clamp(23px, 3vw, 31px);
          letter-spacing: -0.8px;
        }

        .risk-intro p {
          margin: 0;
          color: var(--muted, #93a39b);
          line-height: 1.7;
          max-width: 760px;
          font-size: 13px;
        }

        .risk-metric-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }

        .risk-metric {
          min-width: 0;
          padding: 19px;
          border-radius: 15px;
          border: 1px solid var(--border, #26342f);
          background: var(--panel, #111a17);
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .risk-metric-label {
          color: var(--muted, #93a39b);
          font-size: 12px;
          line-height: 1.4;
        }

        .risk-metric-value {
          font-size: clamp(22px, 2.5vw, 30px);
          letter-spacing: -0.8px;
          overflow-wrap: anywhere;
        }

        .risk-metric-detail {
          color: var(--muted, #93a39b);
          font-size: 11px;
          line-height: 1.5;
        }

        .risk-tone-positive .risk-metric-value {
          color: #42d6a4;
        }

        .risk-tone-negative .risk-metric-value {
          color: #ff7777;
        }

        .risk-tone-warning .risk-metric-value {
          color: #e8bf70;
        }

        .risk-section {
          padding: 22px;
          border-radius: 18px;
          border: 1px solid var(--border, #26342f);
          background: var(--panel, #111a17);
          min-width: 0;
        }

        .risk-section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 20px;
        }

        .risk-section-heading h2 {
          margin: 0 0 6px;
          font-size: 17px;
        }

        .risk-section-heading p {
          margin: 0;
          color: var(--muted, #93a39b);
          font-size: 12px;
          line-height: 1.6;
        }

        .risk-chart {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .risk-chart-row {
          display: grid;
          grid-template-columns: 105px minmax(0, 1fr) 80px;
          align-items: center;
          gap: 12px;
          font-size: 12px;
        }

        .risk-chart-label {
          color: var(--muted, #93a39b);
          overflow-wrap: anywhere;
        }

        .risk-bar-track {
          height: 8px;
          background: var(--border, #26342f);
          border-radius: 99px;
          overflow: hidden;
        }

        .risk-bar {
          height: 100%;
          border-radius: inherit;
          min-width: 0;
          transition: width 250ms ease;
        }

        .risk-bar-green {
          background: #42d6a4;
        }

        .risk-bar-red {
          background: #ff7777;
        }

        .risk-bar-gold {
          background: #e8bf70;
        }

        .risk-chart-value {
          text-align: right;
          font-weight: 700;
          overflow-wrap: anywhere;
        }

        .risk-two-column {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
        }

        .risk-insight {
          border: 1px solid var(--border, #26342f);
          border-radius: 13px;
          padding: 16px;
          margin-top: 16px;
          font-size: 12px;
          line-height: 1.7;
          color: var(--muted, #93a39b);
        }

        .risk-insight strong {
          display: block;
          color: var(--text, inherit);
          margin-bottom: 5px;
        }

        .risk-table-wrap {
          overflow-x: auto;
          width: 100%;
        }

        .risk-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 520px;
          font-size: 12px;
        }

        .risk-table th {
          color: var(--muted, #93a39b);
          font-size: 10px;
          letter-spacing: .8px;
          text-align: left;
          padding: 12px;
          border-bottom: 1px solid var(--border, #26342f);
          white-space: nowrap;
        }

        .risk-table td {
          padding: 14px 12px;
          border-bottom: 1px solid var(--border, #26342f);
        }

        .risk-table tr:last-child td {
          border-bottom: none;
        }

        .risk-pill {
          display: inline-flex;
          padding: 5px 9px;
          border-radius: 99px;
          font-size: 10px;
          font-weight: 700;
          background: var(--border, #26342f);
        }

        .risk-pill-win {
          color: #42d6a4;
        }

        .risk-pill-loss {
          color: #ff7777;
        }

        .risk-pill-breakeven {
          color: #e8bf70;
        }

        .risk-empty {
          padding: 28px 16px;
          text-align: center;
          border: 1px dashed var(--border, #26342f);
          border-radius: 12px;
          color: var(--muted, #93a39b);
          font-size: 12px;
          line-height: 1.7;
        }

        .risk-disclaimer {
          margin: 0;
          font-size: 11px;
          line-height: 1.7;
          color: var(--muted, #93a39b);
        }

        @media (max-width: 1000px) {
          .risk-metric-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 700px) {
          .risk-two-column {
            grid-template-columns: minmax(0, 1fr);
          }

          .risk-section {
            padding: 16px;
          }

          .risk-chart-row {
            grid-template-columns: 85px minmax(0, 1fr) 65px;
            gap: 8px;
          }

          .risk-intro {
            padding: 19px;
          }
        }

        @media (max-width: 390px) {
          .risk-metric-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>

      <section className="risk-intro">
        <span className="risk-intro-label">
          <span>●</span>
          CAPITAL PROTECTION
        </span>

        <h2>Understand your risk. Protect your edge.</h2>

        <p>
          Review your drawdown, losing streaks, risk consistency, and
          execution discipline. The goal is to understand how you manage
          losses and whether your process remains consistent over time.
        </p>
      </section>

      <section className="risk-metric-grid">
        <MetricCard
          label="Maximum drawdown"
          value={signedR(-analysis.maxDrawdown)}
          detail="Largest peak-to-trough decline in realized R"
          tone={analysis.maxDrawdown > 0 ? "negative" : "default"}
        />

        <MetricCard
          label="Current drawdown"
          value={signedR(-analysis.currentDrawdown)}
          detail="Decline from the highest cumulative R reached"
          tone={analysis.currentDrawdown > 0 ? "negative" : "positive"}
        />

        <MetricCard
          label="Longest losing streak"
          value={`${analysis.longestLosingStreak}`}
          detail={`Current consecutive losses: ${analysis.currentLosingStreak}`}
          tone={analysis.currentLosingStreak > 0 ? "warning" : "default"}
        />

        <MetricCard
          label="Rule compliance"
          value={
            analysis.ruleCompliance === null
              ? "—"
              : percentage(analysis.ruleCompliance)
          }
          detail="Share of trades explicitly marked Yes out of trades with recorded rule adherence"
          tone={
            analysis.ruleCompliance !== null &&
            analysis.ruleCompliance >= 80
              ? "positive"
              : "warning"
          }
        />

        <MetricCard
          label="Closed trades"
          value={`${analysis.analyzed.length}`}
          detail={`${analysis.wins.length} wins · ${analysis.losses.length} losses · ${analysis.breakevens.length} breakeven`}
        />

        <MetricCard
          label="Win rate"
          value={percentage(analysis.winRate)}
          detail="Wins divided by wins and losses; breakevens excluded"
          tone={analysis.winRate >= 50 ? "positive" : "default"}
        />

        <MetricCard
          label="Realized performance"
          value={signedR(analysis.totalRealizedR)}
          detail={`${analysis.realizedTrades.length} trades with calculable R`}
          tone={
            analysis.totalRealizedR > 0
              ? "positive"
              : analysis.totalRealizedR < 0
                ? "negative"
                : "default"
          }
        />

        <MetricCard
          label="Average risk amount"
          value={money(analysis.averageRisk)}
          detail="Average recorded risk across trades with positive risk amounts"
        />
      </section>

      <div className="risk-two-column">
        <Section
          title="Drawdown analysis"
          description="Track declines from previous cumulative performance highs."
        >
          {!hasTrades ? (
            <div className="risk-empty">
              Save closed trades to begin your risk analysis.
            </div>
          ) : analysis.realizedTrades.length === 0 ? (
            <div className="risk-empty">
              No trades have both a valid exit price and a positive recorded
              risk amount. Realized P/L cannot yet be calculated.
            </div>
          ) : (
            <>
              <div className="risk-chart">
                {[
                  {
                    label: "Maximum",
                    value: analysis.maxDrawdown,
                    color: "risk-bar-red",
                  },
                  {
                    label: "Current",
                    value: analysis.currentDrawdown,
                    color: "risk-bar-gold",
                  },
                ].map((item) => (
                  <div className="risk-chart-row" key={item.label}>
                    <span className="risk-chart-label">{item.label}</span>

                    <div className="risk-bar-track">
                      <div
                        className={`risk-bar ${item.color}`}
                        style={{
                          width:
                            analysis.maxDrawdown > 0
                              ? `${Math.min(
                                  100,
                                  (item.value / analysis.maxDrawdown) * 100,
                                )}%`
                              : "0%",
                        }}
                      />
                    </div>

                    <strong className="risk-chart-value">
                      {signedR(-item.value)}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="risk-insight">
                <strong>Recovery status</strong>
                {analysis.currentDrawdown === 0
                  ? "Your cumulative realized R is at its highest recorded level."
                  : `Your cumulative performance is ${signedR(
                      -analysis.recoveryNeeded,
                    )} below its previous peak. Positive realized R is needed to recover.`}
              </div>
            </>
          )}
        </Section>

        <Section
          title="Risk consistency"
          description="Understand how much your recorded monetary risk varies."
        >
          <div className="risk-chart">
            <div className="risk-chart-row">
              <span className="risk-chart-label">Average risk</span>

              <div className="risk-bar-track">
                <div
                  className="risk-bar risk-bar-green"
                  style={{
                    width: analysis.averageRisk > 0 ? "100%" : "0%",
                  }}
                />
              </div>

              <strong className="risk-chart-value">
                {money(analysis.averageRisk)}
              </strong>
            </div>

            <div className="risk-chart-row">
              <span className="risk-chart-label">Variation</span>

              <div className="risk-bar-track">
                <div
                  className="risk-bar risk-bar-gold"
                  style={{
                    width: `${Math.min(100, analysis.riskVariation)}%`,
                  }}
                />
              </div>

              <strong className="risk-chart-value">
                {percentage(analysis.riskVariation)}
              </strong>
            </div>
          </div>

          <div className="risk-insight">
            <strong>What this means</strong>
            {analysis.averageRisk === 0
              ? "Record a positive risk amount on your trades to calculate risk consistency."
              : analysis.riskVariation <= 10
                ? "Your recorded risk amounts are relatively consistent. Compare them against your personal risk limit to assess whether they match your plan."
                : "Your recorded risk amounts vary noticeably. Review whether this reflects a deliberate plan or inconsistent position sizing."}
          </div>
        </Section>
      </div>

      <Section
        title="Losing streak analysis"
        description="Review consecutive losses without treating them as proof that your strategy has stopped working."
      >
        <div className="risk-metric-grid">
          <MetricCard
            label="Longest streak"
            value={`${analysis.longestLosingStreak} losses`}
            detail="Largest consecutive sequence of recorded losses"
            tone={analysis.longestLosingStreak >= 3 ? "warning" : "default"}
          />

          <MetricCard
            label="Current streak"
            value={`${analysis.currentLosingStreak} losses`}
            detail="Consecutive losses at the end of the date-sorted trade history"
            tone={analysis.currentLosingStreak > 0 ? "negative" : "positive"}
          />

          <MetricCard
            label="Total losses"
            value={`${analysis.losses.length}`}
            detail="All recorded closed losses"
            tone="negative"
          />

          <MetricCard
            label="Breakeven trades"
            value={`${analysis.breakevens.length}`}
            detail="Recorded breakeven outcomes"
            tone="default"
          />
        </div>

        <div className="risk-insight">
          <strong>Mentor's reminder</strong>
          A losing streak is a signal to review execution, market conditions,
          and your setup criteria. It is not an automatic instruction to
          increase risk, revenge trade, or abandon a valid strategy.
        </div>
      </Section>

      <Section
        title="Discipline versus results"
        description="Compare recorded outcomes for trades with different rule-following assessments."
      >
        <div className="risk-table-wrap">
          <table className="risk-table">
            <thead>
              <tr>
                <th>EXECUTION</th>
                <th>TRADES</th>
                <th>WINS</th>
                <th>LOSSES</th>
                <th>WIN RATE</th>
                <th>AVERAGE R</th>
              </tr>
            </thead>

            <tbody>
              {analysis.disciplineGroups.map((group) => (
                <tr key={group.key}>
                  <td>{group.label}</td>
                  <td>{group.count}</td>
                  <td>{group.wins}</td>
                  <td>{group.losses}</td>
                  <td>
                    {group.winRate === null
                      ? "—"
                      : percentage(group.winRate)}
                  </td>
                  <td>
                    {group.averageR === null
                      ? "—"
                      : signedR(group.averageR)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="risk-insight">
          <strong>How to use this comparison</strong>
          If rule-following trades perform better, that is useful evidence
          to investigate. If they do not, examine sample size, setup quality,
          and market conditions before drawing conclusions. The comparison
          describes your recorded history; it does not establish causation.
        </div>
      </Section>

      <Section
        title="Recent realized outcomes"
        description="Trades with valid exit prices, ordered from oldest to newest in the underlying analysis."
      >
        {analysis.realizedTrades.length === 0 ? (
          <div className="risk-empty">
            No realized outcomes can be calculated yet. Make sure closed
            trades have valid exit prices and positive risk amounts.
          </div>
        ) : (
          <div className="risk-table-wrap">
            <table className="risk-table">
              <thead>
                <tr>
                  <th>DATE</th>
                  <th>INSTRUMENT</th>
                  <th>RESULT</th>
                  <th>REALIZED R</th>
                  <th>REALIZED P/L</th>
                </tr>
              </thead>

              <tbody>
                {[...analysis.realizedTrades]
                  .reverse()
                  .slice(0, 10)
                  .map((item) => (
                    <tr key={item.trade.id}>
                      <td>{item.trade.date || "—"}</td>
                      <td>{item.trade.instrument || "Unknown"}</td>
                      <td>
                        <span
                          className={`risk-pill risk-pill-${item.result.toLowerCase()}`}
                        >
                          {item.result}
                        </span>
                      </td>
                      <td>{signedR(item.realizedR)}</td>
                      <td>{money(item.realizedPnL)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <p className="risk-disclaimer">
        Calculations use the prices and risk amounts recorded in your journal.
        Realized R is calculated from entry, stop-loss, exit price, and trade
        direction. Realized monetary P/L is calculated only when a positive
        risk amount is recorded. Fees, commissions, swaps, slippage, and
        account-level deposits or withdrawals are not included. Drawdown is
        measured in cumulative R, not account-equity percentage.
        {analysis.hasUnmeasurableOutcomes
          ? " Some closed trades lack a valid exit price, so they are excluded from realized-R calculations but remain included in outcome-based statistics."
          : ""}
      </p>
    </div>
  )
}