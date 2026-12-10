import { useEffect, useMemo, useState } from "react"
import type { FormEvent, ReactNode } from "react"
import "./TradeJournal.css"

import {
  loadTrades,
  saveTrades,
  subscribeToTradeUpdates,
} from "./tradeStorage"

import TradeScreenshots from "./TradeScreenshots"
import { deleteAllTradeScreenshots } from "./tradeScreenshotStorage"

export type JournalTrade = {
  id: string
  date: string
  instrument: string
  direction: string
  session: string
  entry: number
  stopLoss: number
  takeProfit: number
  exitPrice: number | null
  riskAmount: number
  result: string
  narrativeTF: string
  structureTF: string
  analysisTF: string
  entryTF: string
  narrative: string
  drawOnLiquidity: string
  liquiditySwept: string
  mss: string
  displacement?: string
  fvg: string
  fvgRetest?: string
  orderBlock: string
  zone: string
  setup: string
  invalidation: string
  emotion: string
  confidence: string
  followedRules: string
  mistakes: string
  lessons: string
  notes: string

  // New explicit assessments.
  // Optional so existing saved records remain compatible.
  dolAssessment?: string
  sweepAssessment?: string
  invalidationAssessment?: string
}

type TradeForm = Omit<JournalTrade, "id">

type TradeJournalProps = {
  tradeToEdit: JournalTrade | null
  onFinishEditing: () => void
}

type ScoreCriterion = {
  title: string
  description: string
  points: number
  earned: boolean
  assessed: boolean
}

const ASSESSMENT_OPTIONS = ["Unclear", "Yes", "No"] as const

const getToday = () => {
  const now = new Date()

  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

const initialForm: TradeForm = {
  date: getToday(),
  instrument: "EURUSD",
  direction: "BUY",
  session: "New York",
  entry: 0,
  stopLoss: 0,
  takeProfit: 0,
  exitPrice: null,
  riskAmount: 10,
  result: "Open",
  narrativeTF: "D1",
  structureTF: "H1",
  analysisTF: "15m",
  entryTF: "5m",
  narrative: "Neutral",
  drawOnLiquidity: "",
  liquiditySwept: "",
  mss: "Unclear",
  displacement: "Unclear",
  fvg: "Unclear",
  fvgRetest: "Unclear",
  orderBlock: "Unclear",
  zone: "Not assessed",
  setup: "",
  invalidation: "",
  emotion: "Calm",
  confidence: "Medium",
  followedRules: "Yes",
  mistakes: "",
  lessons: "",
  notes: "",

  dolAssessment: "Unclear",
  sweepAssessment: "Unclear",
  invalidationAssessment: "Unclear",
}

function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="journal-field">
      <span>{label}</span>
      {children}
    </label>
  )
}

function normalizeTrade(trade: JournalTrade): JournalTrade {
  return {
    ...initialForm,
    ...trade,

    displacement: trade.displacement ?? "Unclear",
    fvgRetest: trade.fvgRetest ?? "Unclear",

    // Do not infer an assessment from an old text description.
    // An old record must be reassessed explicitly.
    dolAssessment: trade.dolAssessment ?? "Unclear",
    sweepAssessment: trade.sweepAssessment ?? "Unclear",
    invalidationAssessment:
      trade.invalidationAssessment ?? "Unclear",
  }
}

function isAssessedYesOrNo(value: string | undefined | null) {
  return value === "Yes" || value === "No"
}

function calculateSMCScore(form: TradeForm): {
  score: number
  assessedPoints: number
  completeness: number
  criteria: ScoreCriterion[]
} {
  const narrativeAssessed =
    form.narrative === "Bullish" ||
    form.narrative === "Bearish"

  const dolAssessment = form.dolAssessment ?? "Unclear"
  const sweepAssessment = form.sweepAssessment ?? "Unclear"
  const invalidationAssessment =
    form.invalidationAssessment ?? "Unclear"

  const dolAssessed = isAssessedYesOrNo(dolAssessment)
  const sweepAssessed = isAssessedYesOrNo(sweepAssessment)

  const mssAssessed = isAssessedYesOrNo(form.mss)

  const displacementAssessed = isAssessedYesOrNo(
    form.displacement,
  )

  const fvgAssessed = isAssessedYesOrNo(form.fvg)

  const retestAssessed = isAssessedYesOrNo(
    form.fvgRetest,
  )

  const zoneAssessed = [
    "Premium",
    "Discount",
    "Equilibrium",
  ].includes(form.zone)

  const invalidationAssessed = isAssessedYesOrNo(
    invalidationAssessment,
  )

  const riskDistance = Math.abs(
    form.entry - form.stopLoss,
  )

  const rewardDistance = Math.abs(
    form.takeProfit - form.entry,
  )

  const rr =
    riskDistance > 0
      ? rewardDistance / riskDistance
      : 0

  const pricesValid =
    Number.isFinite(form.entry) &&
    Number.isFinite(form.stopLoss) &&
    Number.isFinite(form.takeProfit) &&
    form.entry > 0 &&
    form.stopLoss > 0 &&
    form.takeProfit > 0

  const rrAssessed =
    pricesValid && riskDistance > 0

  const criteria: ScoreCriterion[] = [
    {
      title: "Directional narrative",
      description:
        "A bullish or bearish higher-timeframe narrative is established.",
      points: 10,
      earned: narrativeAssessed,
      assessed: narrativeAssessed,
    },
    {
      title: "Draw on liquidity",
      description:
        "A specific liquidity target has been explicitly identified.",
      points: 10,
      earned: dolAssessment === "Yes",
      assessed: dolAssessed,
    },
    {
      title: "Liquidity sweep",
      description:
        "The relevant liquidity sweep has been explicitly confirmed.",
      points: 10,
      earned: sweepAssessment === "Yes",
      assessed: sweepAssessed,
    },
    {
      title: "Market structure shift",
      description:
        "A meaningful MSS is confirmed in the intended direction.",
      points: 15,
      earned: form.mss === "Yes",
      assessed: mssAssessed,
    },
    {
      title: "Displacement",
      description:
        "Directional displacement supports the structure shift.",
      points: 15,
      earned: form.displacement === "Yes",
      assessed: displacementAssessed,
    },
    {
      title: "Fair Value Gap",
      description:
        "An identifiable FVG supports the selected entry model.",
      points: 10,
      earned: form.fvg === "Yes",
      assessed: fvgAssessed,
    },
    {
      title: "FVG retest",
      description:
        "Price has retested the relevant FVG.",
      points: 10,
      earned: form.fvgRetest === "Yes",
      assessed: retestAssessed,
    },
    {
      title: "Premium / discount",
      description:
        "The entry zone aligns with the narrative and dealing range.",
      points: 10,
      earned:
        (form.narrative === "Bullish" &&
          form.zone === "Discount") ||
        (form.narrative === "Bearish" &&
          form.zone === "Premium"),
      assessed:
        zoneAssessed && narrativeAssessed,
    },
    {
      title: "Invalidation defined",
      description:
        "A valid setup invalidation level or structural condition is explicitly confirmed.",
      points: 5,
      earned:
        invalidationAssessment === "Yes" &&
        Boolean(form.invalidation.trim()),
      assessed: invalidationAssessed,
    },
    {
      title: "Planned risk-to-reward",
      description:
        "The planned reward is at least twice the price risk.",
      points: 5,
      earned: rr >= 2,
      assessed: rrAssessed,
    },
  ]

  const score = criteria.reduce(
    (total, criterion) =>
      total +
      (criterion.assessed && criterion.earned
        ? criterion.points
        : 0),
    0,
  )

  const assessedPoints = criteria.reduce(
    (total, criterion) =>
      total +
      (criterion.assessed
        ? criterion.points
        : 0),
    0,
  )

  const completeness = assessedPoints

  return {
    score,
    assessedPoints,
    completeness,
    criteria,
  }
}

function getScoreLabel(score: number) {
  if (score >= 80) {
    return {
      label: "Strong checklist alignment",
      description:
        "Most checklist criteria are satisfied. Verify the actual chart evidence and your trading model before entering.",
      className: "smc-score-strong",
    }
  }

  if (score >= 60) {
    return {
      label: "Moderate checklist alignment",
      description:
        "Review the unsatisfied and unassessed criteria before deciding whether the setup qualifies.",
      className: "smc-score-moderate",
    }
  }

  return {
    label: "Weak or incomplete alignment",
    description:
      "Few checklist points have been earned so far. Check whether criteria are genuinely absent or simply not assessed.",
    className: "smc-score-weak",
  }
}

export default function TradeJournal({
  tradeToEdit,
  onFinishEditing,
}: TradeJournalProps) {
  const [draftTradeId, setDraftTradeId] = useState(
    () => crypto.randomUUID(),
  )

  const [form, setForm] = useState<TradeForm>(initialForm)

  const [savedTrades, setSavedTrades] = useState<JournalTrade[]>(
    () =>
      loadTrades<JournalTrade>().map(normalizeTrade),
  )

  const [message, setMessage] = useState("")
  const [editingTradeId, setEditingTradeId] =
    useState<string | null>(null)

  useEffect(() => {
    const unsubscribe = subscribeToTradeUpdates(() => {
      setSavedTrades(
        loadTrades<JournalTrade>().map(normalizeTrade),
      )
    })

    return unsubscribe
  }, [])

  useEffect(() => {
    if (!tradeToEdit) return

    const normalized = normalizeTrade(tradeToEdit)
    const { id, ...tradeFields } = normalized

    setForm(tradeFields)
    setEditingTradeId(id)
    setMessage(`Editing ${tradeToEdit.instrument} trade.`)
  }, [tradeToEdit])

  const scoreData = useMemo(
    () => calculateSMCScore(form),
    [form],
  )

  const scoreStatus = getScoreLabel(scoreData.score)

  function persistTrades(
    trades: JournalTrade[],
  ): boolean {
    return saveTrades(trades)
  }

  const update = (
    key: keyof TradeForm,
    value: string | number | null,
  ) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }))
  }

  const risk = Math.abs(
    form.entry - form.stopLoss,
  )

  const reward = Math.abs(
    form.takeProfit - form.entry,
  )

  const rr =
    risk > 0
      ? reward / risk
      : 0

  function resetForm() {
    setForm({
      ...initialForm,
      date: getToday(),
    })

    setEditingTradeId(null)
    setDraftTradeId(crypto.randomUUID())
    setMessage("")
    onFinishEditing()
  }

  function saveTrade(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (
      !Number.isFinite(form.entry) ||
      !Number.isFinite(form.stopLoss) ||
      !Number.isFinite(form.takeProfit) ||
      form.entry <= 0 ||
      form.stopLoss <= 0 ||
      form.takeProfit <= 0
    ) {
      setMessage(
        "Enter a valid entry, stop-loss, and take-profit.",
      )
      return
    }

    if (
      (form.direction === "BUY" &&
        !(
          form.stopLoss < form.entry &&
          form.takeProfit > form.entry
        )) ||
      (form.direction === "SELL" &&
        !(
          form.takeProfit < form.entry &&
          form.stopLoss > form.entry
        ))
    ) {
      setMessage(
        "Check your prices. Stop-loss and take-profit are on the wrong sides of entry.",
      )
      return
    }

    if (
      !Number.isFinite(form.riskAmount) ||
      form.riskAmount < 0
    ) {
      setMessage("Enter a valid risk amount.")
      return
    }

    const wasEditing = editingTradeId !== null

    const trade: JournalTrade = {
      ...form,
      id: editingTradeId ?? draftTradeId,
    }

    const updatedTrades = wasEditing
      ? savedTrades.map((existing) =>
          existing.id === editingTradeId
            ? trade
            : existing,
        )
      : [trade, ...savedTrades]

    if (!persistTrades(updatedTrades)) {
      setMessage(
        "Unable to save trades. Browser storage may be unavailable.",
      )
      return
    }

    setSavedTrades(updatedTrades)

    setForm({
      ...initialForm,
      date: getToday(),
    })

    setEditingTradeId(null)

    setMessage(
      wasEditing
        ? "Trade updated successfully."
        : "Trade saved successfully in this browser.",
    )

    if (!wasEditing) {
      setDraftTradeId(crypto.randomUUID())
    }

    if (wasEditing) {
      onFinishEditing()
    }
  }

  function deleteTrade(id: string) {
    if (
      !window.confirm(
        "Delete this journal record?",
      )
    ) {
      return
    }

    const updatedTrades = savedTrades.filter(
      (trade) => trade.id !== id,
    )

    if (!persistTrades(updatedTrades)) {
      setMessage(
        "Unable to delete the trade. Please try again.",
      )
      return
    }

    setSavedTrades(updatedTrades)

    if (editingTradeId === id) {
      setForm({
        ...initialForm,
        date: getToday(),
      })

      setEditingTradeId(null)
      onFinishEditing()
    }

    void deleteAllTradeScreenshots(id).catch(
      (error) => {
        console.error(
          "Unable to delete trade screenshots:",
          error,
        )
      },
    )

    setMessage("Trade deleted.")
  }

  return (
    <div className="journal-workspace">
      <div className="journal-intro">
        <div>
          <span className="journal-kicker">
            TRADE MANAGEMENT
          </span>

          <h2>
            {editingTradeId
              ? "Edit trade"
              : "Record a trade"}
          </h2>

          <p>
            {editingTradeId
              ? "Update your trade details, analysis, execution, and lessons."
              : "Document your setup, execution, psychology, and lessons."}
          </p>
        </div>

        <div className="journal-count">
          <strong>{savedTrades.length}</strong>
          <span>Saved trades</span>
        </div>
      </div>

      {message && (
        <div
          className="journal-message"
          role="status"
        >
          {message}

          <button
            type="button"
            onClick={() => setMessage("")}
          >
            Dismiss
          </button>
        </div>
      )}

      <form
        className="journal-form"
        onSubmit={saveTrade}
      >
        <section className="journal-section">
          <h3>01 · Trade details</h3>

          <div className="journal-grid">
            <Field label="Trade date">
              <input
                type="date"
                value={form.date}
                onChange={(e) =>
                  update("date", e.target.value)
                }
                required
              />
            </Field>

            <Field label="Instrument">
              <select
                value={form.instrument}
                onChange={(e) =>
                  update("instrument", e.target.value)
                }
              >
                {[
                  "EURUSD",
                  "GBPUSD",
                  "AUDUSD",
                  "EURAUD",
                  "USDCAD",
                  "USDJPY",
                  "XAUUSD",
                  "US30",
                  "Other",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Direction">
              <select
                value={form.direction}
                onChange={(e) =>
                  update("direction", e.target.value)
                }
              >
                <option value="BUY">Buy</option>
                <option value="SELL">Sell</option>
              </select>
            </Field>

            <Field label="Trading session">
              <select
                value={form.session}
                onChange={(e) =>
                  update("session", e.target.value)
                }
              >
                {[
                  "Asian",
                  "London",
                  "New York",
                  "London / New York overlap",
                  "Other",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Entry price">
              <input
                type="number"
                step="any"
                value={form.entry || ""}
                onChange={(e) =>
                  update(
                    "entry",
                    Number(e.target.value),
                  )
                }
                required
              />
            </Field>

            <Field label="Stop-loss">
              <input
                type="number"
                step="any"
                value={form.stopLoss || ""}
                onChange={(e) =>
                  update(
                    "stopLoss",
                    Number(e.target.value),
                  )
                }
                required
              />
            </Field>

            <Field label="Take-profit">
              <input
                type="number"
                step="any"
                value={form.takeProfit || ""}
                onChange={(e) =>
                  update(
                    "takeProfit",
                    Number(e.target.value),
                  )
                }
                required
              />
            </Field>

            <Field label="Actual exit price (optional)">
              <input
                type="number"
                step="any"
                value={form.exitPrice ?? ""}
                onChange={(e) =>
                  update(
                    "exitPrice",
                    e.target.value === ""
                      ? null
                      : Number(e.target.value),
                  )
                }
              />
            </Field>

            <Field label="Planned risk amount ($)">
              <input
                type="number"
                min="0"
                step="any"
                value={form.riskAmount}
                onChange={(e) =>
                  update(
                    "riskAmount",
                    Number(e.target.value),
                  )
                }
                required
              />
            </Field>

            <Field label="Trade status">
              <select
                value={form.result}
                onChange={(e) =>
                  update("result", e.target.value)
                }
              >
                {[
                  "Open",
                  "Win",
                  "Loss",
                  "Breakeven",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="journal-calculations">
            <div>
              <span>Price risk</span>
              <strong>
                {risk.toPrecision(5)}
              </strong>
            </div>

            <div>
              <span>Price reward</span>
              <strong>
                {reward.toPrecision(5)}
              </strong>
            </div>

            <div>
              <span>Planned R:R</span>
              <strong>
                {risk > 0
                  ? `1:${rr.toFixed(2)}`
                  : "—"}
              </strong>
            </div>
          </div>

          <p className="journal-help">
            Price risk is the distance between entry and
            stop-loss, not the money risked. Pip values and
            monetary P/L require instrument-specific
            calculations.
          </p>
        </section>

        <section className="journal-section">
          <h3>02 · SMC / ICT analysis</h3>

          <div className="journal-grid">
            {(
              [
                [
                  "narrativeTF",
                  "Narrative timeframe",
                  ["D1", "W1", "H4"],
                ],
                [
                  "structureTF",
                  "Structure timeframe",
                  ["H4", "H1", "15m"],
                ],
                [
                  "analysisTF",
                  "Analysis timeframe",
                  ["H1", "15m", "5m"],
                ],
                [
                  "entryTF",
                  "Entry timeframe",
                  ["15m", "5m", "3m", "1m"],
                ],
              ] as const
            ).map(([key, label, options]) => (
              <Field
                key={key}
                label={label}
              >
                <select
                  value={form[key]}
                  onChange={(e) =>
                    update(key, e.target.value)
                  }
                >
                  {options.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
            ))}

            <Field label="Market narrative">
              <select
                value={form.narrative}
                onChange={(e) =>
                  update("narrative", e.target.value)
                }
              >
                {[
                  "Bullish",
                  "Bearish",
                  "Neutral",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Draw on liquidity identified?">
              <select
                value={
                  form.dolAssessment ?? "Unclear"
                }
                onChange={(e) =>
                  update(
                    "dolAssessment",
                    e.target.value,
                  )
                }
              >
                {ASSESSMENT_OPTIONS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Draw on liquidity details">
              <input
                value={form.drawOnLiquidity}
                onChange={(e) =>
                  update(
                    "drawOnLiquidity",
                    e.target.value,
                  )
                }
                placeholder="e.g. PDH, PWL, equal highs"
              />
            </Field>

            <Field label="Liquidity swept?">
              <select
                value={
                  form.sweepAssessment ?? "Unclear"
                }
                onChange={(e) =>
                  update(
                    "sweepAssessment",
                    e.target.value,
                  )
                }
              >
                {ASSESSMENT_OPTIONS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Liquidity sweep details">
              <input
                value={form.liquiditySwept}
                onChange={(e) =>
                  update(
                    "liquiditySwept",
                    e.target.value,
                  )
                }
                placeholder="e.g. Asian low, SSL"
              />
            </Field>

            <Field label="MSS confirmed?">
              <select
                value={form.mss}
                onChange={(e) =>
                  update("mss", e.target.value)
                }
              >
                {ASSESSMENT_OPTIONS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Displacement confirmed?">
              <select
                value={
                  form.displacement ?? "Unclear"
                }
                onChange={(e) =>
                  update(
                    "displacement",
                    e.target.value,
                  )
                }
              >
                {ASSESSMENT_OPTIONS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="FVG present?">
              <select
                value={form.fvg}
                onChange={(e) =>
                  update("fvg", e.target.value)
                }
              >
                {ASSESSMENT_OPTIONS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="FVG retest confirmed?">
              <select
                value={
                  form.fvgRetest ?? "Unclear"
                }
                onChange={(e) =>
                  update(
                    "fvgRetest",
                    e.target.value,
                  )
                }
              >
                {ASSESSMENT_OPTIONS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Order block used?">
              <select
                value={form.orderBlock}
                onChange={(e) =>
                  update(
                    "orderBlock",
                    e.target.value,
                  )
                }
              >
                {ASSESSMENT_OPTIONS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Price zone">
              <select
                value={form.zone}
                onChange={(e) =>
                  update("zone", e.target.value)
                }
              >
                {[
                  "Not assessed",
                  "Premium",
                  "Discount",
                  "Equilibrium",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Setup model">
              <input
                value={form.setup}
                onChange={(e) =>
                  update("setup", e.target.value)
                }
                placeholder="e.g. Sweep + displacement + FVG"
              />
            </Field>

            <Field label="Invalidation defined?">
              <select
                value={
                  form.invalidationAssessment ??
                  "Unclear"
                }
                onChange={(e) =>
                  update(
                    "invalidationAssessment",
                    e.target.value,
                  )
                }
              >
                {ASSESSMENT_OPTIONS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Invalidation level or condition">
              <input
                value={form.invalidation}
                onChange={(e) =>
                  update(
                    "invalidation",
                    e.target.value,
                  )
                }
                placeholder="e.g. protected low broken"
              />
            </Field>
          </div>

          <p className="journal-help">
            Assess what the chart actually shows. Yes means
            confirmed, No means assessed and absent, and
            Unclear means you cannot confidently determine
            the answer. Text descriptions alone do not earn
            checklist points.
          </p>
        </section>

        <section
          className={`smc-score-panel ${scoreStatus.className}`}
          aria-live="polite"
        >
          <div className="smc-score-header">
            <div>
              <span className="smc-score-kicker">
                SETUP QUALITY CHECK
              </span>

              <h3>SMC Quality Score</h3>

              <p>
                {scoreStatus.description}
              </p>
            </div>

            <div className="smc-score-number">
              <strong>{scoreData.score}</strong>
              <span>/ 100</span>
            </div>
          </div>

          <div
            className="smc-score-track"
            role="progressbar"
            aria-label="SMC checklist points earned"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={scoreData.score}
          >
            <div
              className="smc-score-fill"
              style={{
                width: `${scoreData.score}%`,
              }}
            />
          </div>

          <div className="smc-score-summary">
            <strong>{scoreStatus.label}</strong>

            <span>
              {scoreData.score} points earned out of 100
            </span>
          </div>

          <div className="smc-score-summary">
            <strong>Assessment completeness</strong>

            <span>
              {scoreData.assessedPoints}/100 points assessed
              {" · "}
              {scoreData.completeness}%
            </span>
          </div>

          <div
            className="smc-score-track"
            role="progressbar"
            aria-label="Assessment completeness"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={scoreData.completeness}
          >
            <div
              className="smc-score-fill"
              style={{
                width: `${scoreData.completeness}%`,
              }}
            />
          </div>

          <div className="smc-score-checklist">
            {scoreData.criteria.map((criterion) => (
              <div
                className={`smc-score-item ${
                  !criterion.assessed
                    ? "smc-score-item-unassessed"
                    : criterion.earned
                      ? "smc-score-item-earned"
                      : "smc-score-item-missed"
                }`}
                key={criterion.title}
              >
                <span className="smc-score-item-icon">
                  {!criterion.assessed
                    ? "?"
                    : criterion.earned
                      ? "✓"
                      : "−"}
                </span>

                <div className="smc-score-item-copy">
                  <strong>{criterion.title}</strong>
                  <span>{criterion.description}</span>
                </div>

                <span className="smc-score-item-points">
                  {criterion.assessed &&
                  criterion.earned
                    ? `+${criterion.points}`
                    : "0"}{" "}
                  / {criterion.points}
                </span>
              </div>
            ))}
          </div>

          <p className="smc-score-disclaimer">
            This score measures checklist alignment, not the
            probability of winning. A losing trade can follow
            a valid setup, and a winning trade can violate
            your rules. Some valid SMC models do not require
            every listed condition. Review the setup in its
            market context.
          </p>
        </section>

        <TradeScreenshots
          key={editingTradeId ?? draftTradeId}
          tradeId={editingTradeId ?? draftTradeId}
        />

        <section className="journal-section">
          <h3>03 · Psychology and execution</h3>

          <div className="journal-grid">
            <Field label="Emotion before entry">
              <select
                value={form.emotion}
                onChange={(e) =>
                  update("emotion", e.target.value)
                }
              >
                {[
                  "Calm",
                  "Confident",
                  "Anxious",
                  "Fearful",
                  "FOMO",
                  "Frustrated",
                  "Revenge",
                  "Tired",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>

            <Field label="Setup confidence">
              <select
                value={form.confidence}
                onChange={(e) =>
                  update("confidence", e.target.value)
                }
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </Field>

            <Field label="Followed trading rules?">
              <select
                value={form.followedRules}
                onChange={(e) =>
                  update(
                    "followedRules",
                    e.target.value,
                  )
                }
              >
                <option>Yes</option>
                <option>Partially</option>
                <option>No</option>
              </select>
            </Field>

            <Field label="Execution mistakes">
              <input
                value={form.mistakes}
                onChange={(e) =>
                  update("mistakes", e.target.value)
                }
                placeholder="e.g. early entry, moved stop"
              />
            </Field>
          </div>

          <Field label="Lessons learned">
            <textarea
              rows={3}
              value={form.lessons}
              onChange={(e) =>
                update("lessons", e.target.value)
              }
              placeholder="What did this trade teach you?"
            />
          </Field>

          <Field label="Trade notes">
            <textarea
              rows={4}
              value={form.notes}
              onChange={(e) =>
                update("notes", e.target.value)
              }
              placeholder="Explain your reasoning, execution, and review."
            />
          </Field>
        </section>

        <div className="journal-submit">
          <button
            type="button"
            className="journal-reset"
            onClick={resetForm}
          >
            {editingTradeId
              ? "Cancel edit"
              : "Reset form"}
          </button>

          <button
            type="submit"
            className="journal-save"
          >
            {editingTradeId
              ? "Update trade"
              : "Save trade"}
          </button>
        </div>
      </form>

      <section className="journal-section journal-saved">
        <h3>Saved trades</h3>

        {savedTrades.length === 0 ? (
          <p className="journal-help">
            No trades saved yet. Complete the form above to
            record your first trade.
          </p>
        ) : (
          savedTrades.map((trade) => (
            <article
              className="saved-trade"
              key={trade.id}
            >
              <div>
                <strong>
                  {trade.instrument} · {trade.direction}
                </strong>

                <span>
                  {trade.date} · {trade.session} ·{" "}
                  {trade.entryTF}
                </span>
              </div>

              <div>
                <strong>{trade.result}</strong>
                <span>
                  {trade.setup || "Setup not specified"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => deleteTrade(trade.id)}
              >
                Delete
              </button>
            </article>
          ))
        )}
      </section>
    </div>
  )
}