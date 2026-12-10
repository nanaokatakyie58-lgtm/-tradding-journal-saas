import { useEffect, useRef, useState } from "react"
import {
  deleteTradeScreenshot,
  getScreenshotBlob,
  getTradeScreenshots,
  saveTradeScreenshot,
  type TradeScreenshot,
} from "./tradeScreenshotStorage"

type ScreenshotView = TradeScreenshot & {
  previewUrl: string
}

type TradeScreenshotsProps = {
  tradeId: string
}

export default function TradeScreenshots({
  tradeId,
}: TradeScreenshotsProps) {
  const [screenshots, setScreenshots] = useState<ScreenshotView[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let active = true
    let createdUrls: string[] = []

    async function loadImages() {
      setLoading(true)

      try {
        const records = await getTradeScreenshots(tradeId)

        const views: ScreenshotView[] = []

        for (const record of records) {
          const blob = await getScreenshotBlob(record.id)

          if (!blob) continue

          const previewUrl = URL.createObjectURL(blob)
          createdUrls.push(previewUrl)

          views.push({
            ...record,
            previewUrl,
          })
        }

        if (active) {
          setScreenshots(views)
        } else {
          createdUrls.forEach(URL.revokeObjectURL)
        }
      } catch (error) {
        console.error("Unable to load trade screenshots:", error)

        if (active) {
          setMessage("Unable to load screenshots. Please refresh and try again.")
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    setScreenshots([])
    void loadImages()

    return () => {
      active = false
      createdUrls.forEach(URL.revokeObjectURL)
    }
  }, [tradeId])

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return

    const selectedFiles = Array.from(files)

    if (selectedFiles.length + screenshots.length > 20) {
      setMessage("You can attach up to 20 screenshots to each trade.")
      return
    }

    const invalidFile = selectedFiles.find(
      (file) =>
        !file.type.startsWith("image/") ||
        file.size > 10 * 1024 * 1024,
    )

    if (invalidFile) {
      setMessage(
        "Choose image files only. Each screenshot must be 10 MB or smaller.",
      )
      return
    }

    setBusy(true)
    setMessage("Uploading screenshots...")

    try {
      const newViews: ScreenshotView[] = []

      for (const file of selectedFiles) {
        const order = screenshots.length + newViews.length

        const saved = await saveTradeScreenshot(
          tradeId,
          file,
          "",
          order,
        )

        const previewUrl = URL.createObjectURL(file)

        newViews.push({
          ...saved,
          previewUrl,
        })
      }

      setScreenshots((current) =>
        [...current, ...newViews].sort((a, b) => a.order - b.order),
      )

      setMessage(
        `${newViews.length} screenshot${newViews.length === 1 ? "" : "s"} added.`,
      )
    } catch (error) {
      console.error("Unable to upload screenshots:", error)

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to upload screenshots.",
      )
    } finally {
      setBusy(false)

      if (fileInput.current) {
        fileInput.current.value = ""
      }
    }
  }

  async function saveCaption(screenshot: ScreenshotView) {
    setBusy(true)

    try {
      const blob = await getScreenshotBlob(screenshot.id)

      if (!blob) {
        throw new Error("Screenshot image not found.")
      }

      const file = new File(
        [blob],
        `screenshot-${screenshot.id}`,
        { type: blob.type || "image/png" },
      )

      await saveTradeScreenshot(
        tradeId,
        file,
        screenshot.caption,
        screenshot.order,
        screenshot.id,
      )

      setMessage("Caption saved.")
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to save caption.",
      )
    } finally {
      setBusy(false)
    }
  }

  async function moveScreenshot(index: number, offset: number) {
    const targetIndex = index + offset

    if (targetIndex < 0 || targetIndex >= screenshots.length) return

    const reordered = [...screenshots]
    const [selected] = reordered.splice(index, 1)
    reordered.splice(targetIndex, 0, selected)

    const previous = [...screenshots]

    const updated = reordered.map((screenshot, order) => ({
      ...screenshot,
      order,
    }))

    setScreenshots(updated)
    setBusy(true)

    try {
      for (const screenshot of updated) {
        const blob = await getScreenshotBlob(screenshot.id)

        if (!blob) continue

        const file = new File(
          [blob],
          `screenshot-${screenshot.id}`,
          { type: blob.type || "image/png" },
        )

        await saveTradeScreenshot(
          tradeId,
          file,
          screenshot.caption,
          screenshot.order,
          screenshot.id,
        )
      }

      setMessage("Screenshot order updated.")
    } catch (error) {
      setScreenshots(previous)

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to reorder screenshots.",
      )
    } finally {
      setBusy(false)
    }
  }

  async function removeScreenshot(screenshot: ScreenshotView) {
    if (!window.confirm("Delete this screenshot?")) return

    setBusy(true)

    try {
      await deleteTradeScreenshot(screenshot.id)

      URL.revokeObjectURL(screenshot.previewUrl)

      const remaining = screenshots
        .filter((item) => item.id !== screenshot.id)
        .map((item, order) => ({ ...item, order }))

      setScreenshots(remaining)

      for (const item of remaining) {
        const blob = await getScreenshotBlob(item.id)

        if (!blob) continue

        const file = new File(
          [blob],
          `screenshot-${item.id}`,
          { type: blob.type || "image/png" },
        )

        await saveTradeScreenshot(
          tradeId,
          file,
          item.caption,
          item.order,
          item.id,
        )
      }

      setMessage("Screenshot deleted.")
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to delete screenshot.",
      )
    } finally {
      setBusy(false)
    }
  }

  function updateCaption(id: string, caption: string) {
    setScreenshots((current) =>
      current.map((item) =>
        item.id === id ? { ...item, caption } : item,
      ),
    )
  }

  return (
    <section className="journal-section">
      <h3>03 · Trade screenshots</h3>

      <p className="journal-help">
        Attach chart evidence for your liquidity sweep, market structure shift,
        entry, and exit. Add captions and arrange images in review order.
      </p>

      <div
        style={{
          border: "1px dashed var(--border-color, #365148)",
          borderRadius: 12,
          padding: 20,
          textAlign: "center",
          marginBottom: 20,
        }}
      >
        <p style={{ marginTop: 0 }}>
          Upload chart screenshots from your device.
        </p>

        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          disabled={busy}
          onChange={(event) => {
            void uploadFiles(event.target.files)
          }}
        />

        <p className="journal-help">
          Maximum 20 screenshots per trade · 10 MB per image.
        </p>
      </div>

      {message && (
        <p className="journal-help" role="status">
          {message}
        </p>
      )}

      {loading ? (
        <p className="journal-help">Loading screenshots...</p>
      ) : screenshots.length === 0 ? (
        <p className="journal-help">
          No screenshots attached yet.
        </p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            gap: 16,
          }}
        >
          {screenshots.map((screenshot, index) => (
            <article
              key={screenshot.id}
              style={{
                border: "1px solid var(--border-color, #365148)",
                borderRadius: 12,
                overflow: "hidden",
                minWidth: 0,
              }}
            >
              <a
                href={screenshot.previewUrl}
                target="_blank"
                rel="noreferrer"
                title="Open full-size screenshot"
              >
                <img
                  src={screenshot.previewUrl}
                  alt={screenshot.caption || `Trade screenshot ${index + 1}`}
                  style={{
                    width: "100%",
                    height: 180,
                    objectFit: "contain",
                    display: "block",
                    background: "#101713",
                  }}
                />
              </a>

              <div style={{ padding: 12 }}>
                <strong>Screenshot {index + 1}</strong>

                <label
                  className="journal-field"
                  style={{ marginTop: 12 }}
                >
                  <span>Caption</span>

                  <input
                    value={screenshot.caption}
                    maxLength={200}
                    disabled={busy}
                    placeholder="e.g. 5m MSS after Asian low sweep"
                    onChange={(event) =>
                      updateCaption(screenshot.id, event.target.value)
                    }
                  />
                </label>

                <button
                  type="button"
                  className="journal-save"
                  disabled={busy}
                  onClick={() => void saveCaption(screenshot)}
                  style={{ marginTop: 10, width: "100%" }}
                >
                  Save caption
                </button>

                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    marginTop: 8,
                  }}
                >
                  <button
                    type="button"
                    className="journal-reset"
                    disabled={busy || index === 0}
                    onClick={() => void moveScreenshot(index, -1)}
                  >
                    ↑ Move up
                  </button>

                  <button
                    type="button"
                    className="journal-reset"
                    disabled={busy || index === screenshots.length - 1}
                    onClick={() => void moveScreenshot(index, 1)}
                  >
                    ↓ Move down
                  </button>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeScreenshot(screenshot)}
                  style={{
                    width: "100%",
                    marginTop: 8,
                    padding: "9px 12px",
                    borderRadius: 8,
                    border: "1px solid #b84a4a",
                    background: "transparent",
                    color: "#e87979",
                    cursor: busy ? "not-allowed" : "pointer",
                  }}
                >
                  Delete screenshot
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}