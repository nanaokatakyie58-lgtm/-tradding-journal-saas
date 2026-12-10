const STORAGE_KEY = "tradding-journal-trades"

const BACKUP_FORMAT = "tradding-journal-backup"
const BACKUP_VERSION = 1

export const TRADES_UPDATED_EVENT = "tradding-journal:trades-updated"

function notifyTradesUpdated(): void {
  if (typeof window === "undefined") return

  window.dispatchEvent(new CustomEvent(TRADES_UPDATED_EVENT))
}

export function loadTrades<T>(): T[] {
  try {
    if (typeof window === "undefined") return []

    const saved = window.localStorage.getItem(STORAGE_KEY)

    if (!saved) return []

    const parsed: unknown = JSON.parse(saved)

    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch (error) {
    console.error("Unable to load saved trades:", error)
    return []
  }
}

export function saveTrades<T>(trades: T[]): boolean {
  try {
    if (typeof window === "undefined") return false
    if (!Array.isArray(trades)) return false

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trades))

    notifyTradesUpdated()

    return true
  } catch (error) {
    console.error("Unable to save trades:", error)
    return false
  }
}

export function subscribeToTradeUpdates(
  callback: () => void
): () => void {
  if (typeof window === "undefined") return () => {}

  window.addEventListener(TRADES_UPDATED_EVENT, callback)

  return () => {
    window.removeEventListener(TRADES_UPDATED_EVENT, callback)
  }
}

export function downloadTradesBackup<T>(trades: T[]): boolean {
  let objectUrl: string | null = null

  try {
    const backup = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      trades,
    }

    const content = JSON.stringify(backup, null, 2)

    const blob = new Blob([content], {
      type: "application/json",
    })

    objectUrl = URL.createObjectURL(blob)

    const link = document.createElement("a")
    const date = new Date().toISOString().slice(0, 10)

    link.href = objectUrl
    link.download = `trading-journal-backup-${date}.json`

    document.body.appendChild(link)
    link.click()
    link.remove()

    return true
  } catch (error) {
    console.error("Unable to create trade backup:", error)
    return false
  } finally {
    if (objectUrl !== null) {
      const urlToRevoke = objectUrl

      window.setTimeout(() => {
        URL.revokeObjectURL(urlToRevoke)
      }, 1000)
    }
  }
}

export async function readTradesBackup<T>(file: File): Promise<T[]> {
  const text = await file.text()

  let parsed: unknown

  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error("This file is not valid JSON.")
  }

  let trades: unknown

  if (Array.isArray(parsed)) {
    trades = parsed
  } else if (
    typeof parsed === "object" &&
    parsed !== null &&
    "format" in parsed &&
    "version" in parsed &&
    "trades" in parsed
  ) {
    const backup = parsed as {
      format: unknown
      version: unknown
      trades: unknown
    }

    if (backup.format !== BACKUP_FORMAT) {
      throw new Error(
        "This backup was not created by this Trading Journal."
      )
    }

    if (backup.version !== BACKUP_VERSION) {
      throw new Error("This backup version is not supported.")
    }

    trades = backup.trades
  } else {
    throw new Error(
      "The file does not contain a recognized trade backup."
    )
  }

  if (!Array.isArray(trades)) {
    throw new Error(
      "The backup does not contain a valid list of trades."
    )
  }

  const validTrades = trades.every(
    (trade: unknown) =>
      typeof trade === "object" &&
      trade !== null &&
      "id" in trade &&
      typeof trade.id === "string" &&
      trade.id.length > 0
  )

  if (!validTrades) {
    throw new Error(
      "Some records are invalid or are missing trade IDs."
    )
  }

  return trades as T[]
}

export function restoreTrades<T>(trades: T[]): boolean {
  if (!Array.isArray(trades)) return false

  return saveTrades(trades)
}