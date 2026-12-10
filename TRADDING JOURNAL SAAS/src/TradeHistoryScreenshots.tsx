import { useEffect, useState } from "react"
import {
  getTradeScreenshots,
  getScreenshotBlob,
  type TradeScreenshot,
} from "./tradeScreenshotStorage"

import "./TradeHistory.css"

type ScreenshotPreview = TradeScreenshot & {
  url: string
}

type Props = {
  tradeId: string
}

export default function TradeHistoryScreenshots({ tradeId }: Props) {
  const [screenshots, setScreenshots] = useState<ScreenshotPreview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    const urls: string[] = []

    async function loadScreenshots() {
      setLoading(true)
      setError("")

      try {
        const records = await getTradeScreenshots(tradeId)
        const previews: ScreenshotPreview[] = []

        for (const record of records) {
          const blob = await getScreenshotBlob(record.id)

          if (!blob) continue

          const url = URL.createObjectURL(blob)
          urls.push(url)

          previews.push({
            ...record,
            url,
          })
        }

        if (active) {
          setScreenshots(previews)
        }
      } catch (err) {
        console.error("Unable to load trade screenshots:", err)

        if (active) {
          setError("Unable to load screenshots. Please try again.")
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    setScreenshots([])
    void loadScreenshots()

    return () => {
      active = false
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [tradeId])

  const [selectedImage, setSelectedImage] =
    useState<ScreenshotPreview | null>(null)

  useEffect(() => {
    setSelectedImage(null)
  }, [tradeId])

  return (
    <section className="detail-section trade-screenshot-review">
      <h3>Trade Chart Evidence</h3>

      {loading ? (
        <p className="history-screenshot-message">
          Loading chart screenshots...
        </p>
      ) : error ? (
        <p className="history-screenshot-error">{error}</p>
      ) : screenshots.length === 0 ? (
        <p className="history-screenshot-message">
          No screenshots have been attached to this trade.
        </p>
      ) : (
        <>
          <p className="history-screenshot-message">
            {screenshots.length} screenshot
            {screenshots.length === 1 ? "" : "s"} attached to this trade.
            Select an image to inspect it.
          </p>

          <div className="history-screenshot-grid">
            {screenshots.map((screenshot, index) => (
              <button
                type="button"
                className="history-screenshot-card"
                key={screenshot.id}
                onClick={() => setSelectedImage(screenshot)}
                aria-label={`View screenshot ${index + 1}: ${
                  screenshot.caption || "Untitled screenshot"
                }`}
              >
                <img
                  src={screenshot.url}
                  alt={screenshot.caption || `Trade chart ${index + 1}`}
                />

                <span className="history-screenshot-number">
                  Screenshot {index + 1}
                </span>

                <span className="history-screenshot-caption">
                  {screenshot.caption || "No caption provided"}
                </span>

                <span className="history-screenshot-open">
                  Click to enlarge ↗
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {selectedImage && (
        <div
          className="history-image-lightbox"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedImage(null)
            }
          }}
        >
          <div
            className="history-image-lightbox-content"
            role="dialog"
            aria-modal="true"
            aria-label="Full-size trade screenshot"
          >
            <div className="history-image-lightbox-header">
              <div>
                <strong>
                  {selectedImage.caption || "Trade screenshot"}
                </strong>

                <span>Click outside the image or close to return.</span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedImage(null)}
                aria-label="Close enlarged screenshot"
              >
                ×
              </button>
            </div>

            <img
              src={selectedImage.url}
              alt={selectedImage.caption || "Enlarged trade chart"}
            />
          </div>
        </div>
      )}
    </section>
  )
}