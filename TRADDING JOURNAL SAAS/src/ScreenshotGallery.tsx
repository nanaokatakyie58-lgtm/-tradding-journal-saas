import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import type { CSSProperties } from "react"

import {
  loadTrades,
  subscribeToTradeUpdates,
} from "./tradeStorage"

import type { JournalTrade } from "./TradeJournal"

import {
  getAllTradeScreenshots,
  getScreenshotBlob,
  updateTradeScreenshotCaption,
  type TradeScreenshot,
} from "./tradeScreenshotStorage"

import "./ScreenshotGallery.css"

type GalleryImage = TradeScreenshot & {
  url: string
}

type TradeGroup = {
  tradeId: string
  trade: JournalTrade | undefined
  screenshots: GalleryImage[]
  latestAdded: number
}

type SortOption =
  | "newest"
  | "oldest"
  | "newest-added"
  | "oldest-added"
  | "instrument"

type CaptionStatus = "idle" | "saving" | "saved" | "error"

export default function ScreenshotGallery() {
  const [groups, setGroups] = useState<TradeGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [expandedGroupId, setExpandedGroupId] =
    useState<string | null>(null)

  const [selectedGroupId, setSelectedGroupId] =
    useState<string | null>(null)

  const [activeImageIndex, setActiveImageIndex] = useState(0)

  const [search, setSearch] = useState("")
  const [instrumentFilter, setInstrumentFilter] = useState("")
  const [sessionFilter, setSessionFilter] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  const [sortBy, setSortBy] =
    useState<SortOption>("newest-added")

  const [captionDrafts, setCaptionDrafts] =
    useState<Record<string, string>>({})

  const [captionStatuses, setCaptionStatuses] =
    useState<Record<string, CaptionStatus>>({})

  const captionTimers = useRef<
    Map<string, ReturnType<typeof setTimeout>>
  >(new Map())

  const captionVersions = useRef<Map<string, number>>(
    new Map(),
  )

  // =========================================
  // LOAD SCREENSHOTS
  // =========================================

  useEffect(() => {
    let active = true
    let createdUrls: string[] = []

    async function loadGallery() {
      setLoading(true)
      setError("")

      const nextUrls: string[] = []

      try {
        const [records, trades] = await Promise.all([
          getAllTradeScreenshots(),
          Promise.resolve(loadTrades<JournalTrade>()),
        ])

        const tradeMap = new Map(
          trades.map((trade) => [trade.id, trade]),
        )

        const grouped = new Map<string, GalleryImage[]>()

        for (const record of records) {
          const blob = await getScreenshotBlob(record.id)

          if (!blob) continue

          const url = URL.createObjectURL(blob)
          nextUrls.push(url)

          const image: GalleryImage = {
            ...record,
            url,
          }

          const existing = grouped.get(record.tradeId) ?? []

          existing.push(image)
          grouped.set(record.tradeId, existing)
        }

        const nextGroups: TradeGroup[] = Array.from(
          grouped.entries(),
        ).map(([tradeId, screenshots]) => {
          const sortedScreenshots = [...screenshots].sort(
            (a, b) => a.order - b.order,
          )

          return {
            tradeId,
            trade: tradeMap.get(tradeId),
            screenshots: sortedScreenshots,
            latestAdded: Math.max(
              ...screenshots.map(
                (image) =>
                  new Date(image.createdAt).getTime() || 0,
              ),
            ),
          }
        })

        nextGroups.sort(
          (a, b) => b.latestAdded - a.latestAdded,
        )

        if (active) {
          createdUrls = nextUrls
          setGroups(nextGroups)

          const drafts: Record<string, string> = {}

          nextGroups.forEach((group) => {
            group.screenshots.forEach((image) => {
              drafts[image.id] = image.caption ?? ""
            })
          })

          setCaptionDrafts(drafts)
        } else {
          nextUrls.forEach(URL.revokeObjectURL)
        }
      } catch (err) {
        console.error(
          "Unable to load screenshot gallery:",
          err,
        )

        if (active) {
          setError(
            "Unable to load your screenshots. Please try again.",
          )
        }

        nextUrls.forEach(URL.revokeObjectURL)
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadGallery()

    return () => {
      active = false

      createdUrls.forEach(URL.revokeObjectURL)
    }
  }, [])

  // =========================================
  // TRADE UPDATE SUBSCRIPTION
  // =========================================

  useEffect(() => {
    const refresh = () => {
      const trades = loadTrades<JournalTrade>()

      const tradeMap = new Map(
        trades.map((trade) => [trade.id, trade]),
      )

      setGroups((current) =>
        current.map((group) => ({
          ...group,
          trade: tradeMap.get(group.tradeId),
        })),
      )
    }

    return subscribeToTradeUpdates(refresh)
  }, [])

  // =========================================
  // CLEAN UP CAPTION TIMERS
  // =========================================

  useEffect(() => {
    return () => {
      captionTimers.current.forEach(clearTimeout)
      captionTimers.current.clear()
    }
  }, [])

  // =========================================
  // KEYBOARD NAVIGATION
  // =========================================

  const selectedGroup = useMemo(
    () =>
      groups.find(
        (group) => group.tradeId === selectedGroupId,
      ) ?? null,
    [groups, selectedGroupId],
  )

  useEffect(() => {
    if (!selectedGroup) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedGroupId(null)
      }

      if (event.key === "ArrowRight") {
        setActiveImageIndex((index) =>
          Math.min(
            index + 1,
            selectedGroup.screenshots.length - 1,
          ),
        )
      }

      if (event.key === "ArrowLeft") {
        setActiveImageIndex((index) =>
          Math.max(index - 1, 0),
        )
      }
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [selectedGroup])

  // =========================================
  // PREVENT BACKGROUND SCROLL IN LIGHTBOX
  // =========================================

  useEffect(() => {
    if (!selectedGroup) return

    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = "hidden"

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [selectedGroup])

  // =========================================
  // FILTER OPTIONS
  // =========================================

  const instruments = useMemo(() => {
    return Array.from(
      new Set(
        groups
          .map((group) => group.trade?.instrument)
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((a, b) => a.localeCompare(b))
  }, [groups])

  const sessions = useMemo(() => {
    return Array.from(
      new Set(
        groups
          .map((group) => group.trade?.session)
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((a, b) => a.localeCompare(b))
  }, [groups])

  // =========================================
  // SEARCH, FILTERS AND SORTING
  // =========================================

  const filteredGroups = useMemo(() => {
    const query = search.trim().toLowerCase()

    let result = groups.filter((group) => {
      const trade = group.trade

      const instrument =
        trade?.instrument ?? "Unknown"

      const session = trade?.session ?? ""

      const tradeDate = trade?.date ?? ""

      if (
        instrumentFilter &&
        instrument !== instrumentFilter
      ) {
        return false
      }

      if (sessionFilter && session !== sessionFilter) {
        return false
      }

      if (dateFrom && (!tradeDate || tradeDate < dateFrom)) {
        return false
      }

      if (dateTo && (!tradeDate || tradeDate > dateTo)) {
        return false
      }

      if (!query) return true

      const searchableValues = [
        instrument,
        tradeDate,
        trade?.direction ?? "",
        trade?.setup ?? "",
        session,
        ...group.screenshots.map(
          (image) => captionDrafts[image.id] ?? image.caption ?? "",
        ),
      ]

      return searchableValues.some((value) =>
        value.toLowerCase().includes(query),
      )
    })

    result = [...result]

    switch (sortBy) {
      case "newest":
        result.sort((a, b) => {
          const dateA = a.trade?.date ?? ""
          const dateB = b.trade?.date ?? ""
          return dateB.localeCompare(dateA)
        })
        break

      case "oldest":
        result.sort((a, b) => {
          const dateA = a.trade?.date ?? ""
          const dateB = b.trade?.date ?? ""
          return dateA.localeCompare(dateB)
        })
        break

      case "oldest-added":
        result.sort((a, b) => a.latestAdded - b.latestAdded)
        break

      case "instrument":
        result.sort((a, b) =>
          (a.trade?.instrument ?? "").localeCompare(
            b.trade?.instrument ?? "",
          ),
        )
        break

      case "newest-added":
      default:
        result.sort((a, b) => b.latestAdded - a.latestAdded)
        break
    }

    return result
  }, [
    groups,
    search,
    instrumentFilter,
    sessionFilter,
    dateFrom,
    dateTo,
    sortBy,
    captionDrafts,
  ])

  // =========================================
  // SUMMARY
  // =========================================

  const totalScreenshots = groups.reduce(
    (total, group) => total + group.screenshots.length,
    0,
  )

  const hasActiveFilters = Boolean(
    search ||
    instrumentFilter ||
    sessionFilter ||
    dateFrom ||
    dateTo,
  )

  // =========================================
  // FORMATTERS
  // =========================================

  const formatDate = (value: string) => {
    if (!value) return "Date not recorded"

    const date = new Date(`${value}T00:00:00`)

    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
  }

  const formatAdded = (value: number) => {
    if (!value) return "Date unavailable"

    return new Date(value).toLocaleString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  // =========================================
  // ACTIONS
  // =========================================

  const toggleGroup = (groupId: string) => {
    setExpandedGroupId((current) =>
      current === groupId ? null : groupId,
    )
  }

  const openImage = (
    group: TradeGroup,
    imageIndex: number,
  ) => {
    setSelectedGroupId(group.tradeId)
    setActiveImageIndex(imageIndex)
  }

  const closeGroup = () => {
    setSelectedGroupId(null)
  }

  const clearFilters = () => {
    setSearch("")
    setInstrumentFilter("")
    setSessionFilter("")
    setDateFrom("")
    setDateTo("")
  }

  // =========================================
  // CAPTION AUTOSAVE
  // =========================================

  const handleCaptionChange = (
    image: GalleryImage,
    value: string,
  ) => {
    setCaptionDrafts((current) => ({
      ...current,
      [image.id]: value,
    }))

    setCaptionStatuses((current) => ({
      ...current,
      [image.id]: "idle",
    }))

    const existingTimer = captionTimers.current.get(image.id)

    if (existingTimer) {
      clearTimeout(existingTimer)
    }

    const version =
      (captionVersions.current.get(image.id) ?? 0) + 1

    captionVersions.current.set(image.id, version)

    const timer = setTimeout(async () => {
      setCaptionStatuses((current) => ({
        ...current,
        [image.id]: "saving",
      }))

      try {
        await updateTradeScreenshotCaption(image.id, value)

        if (captionVersions.current.get(image.id) !== version) {
          return
        }

        setGroups((current) =>
          current.map((group) => ({
            ...group,
            screenshots: group.screenshots.map((screenshot) =>
              screenshot.id === image.id
                ? { ...screenshot, caption: value }
                : screenshot,
            ),
          })),
        )

        setCaptionStatuses((current) => ({
          ...current,
          [image.id]: "saved",
        }))
      } catch (err) {
        console.error("Unable to save screenshot caption:", err)

        if (captionVersions.current.get(image.id) === version) {
          setCaptionStatuses((current) => ({
            ...current,
            [image.id]: "error",
          }))
        }
      } finally {
        captionTimers.current.delete(image.id)
      }
    }, 650)

    captionTimers.current.set(image.id, timer)
  }

  const currentImage =
    selectedGroup?.screenshots[activeImageIndex] ?? null

  const currentCaption = currentImage
    ? captionDrafts[currentImage.id] ?? currentImage.caption ?? ""
    : ""

  // =========================================
  // RENDER
  // =========================================

  return (
    <section className="screenshot-gallery">

      {/* TOOLBAR */}

      <div className="gallery-toolbar">
        <div className="gallery-toolbar-info">
          <span className="gallery-eyebrow">
            TRADE EVIDENCE
          </span>

          <h2>Screenshot Gallery</h2>

          <p>
            Your chart evidence, organized by trade.
          </p>
        </div>

        <label className="gallery-search">
          <span aria-hidden="true">⌕</span>

          <input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search screenshots..."
            aria-label="Search screenshot gallery"
          />
        </label>
      </div>

      {/* SUMMARY */}

      <div className="gallery-summary">

        <div className="gallery-summary-card">
          <span>TRADE GROUPS</span>
          <strong>{groups.length}</strong>
        </div>

        <div className="gallery-summary-card">
          <span>SCREENSHOTS</span>
          <strong>{totalScreenshots}</strong>
        </div>

        <div className="gallery-summary-card">
          <span>DISPLAYING</span>
          <strong>{filteredGroups.length} groups</strong>
        </div>

      </div>

      {/* FILTERS */}

      <div className="gallery-filters">

        <label className="gallery-filter">
          <span>Instrument</span>

          <select
            value={instrumentFilter}
            onChange={(event) =>
              setInstrumentFilter(event.target.value)
            }
          >
            <option value="">All instruments</option>

            {instruments.map((instrument) => (
              <option key={instrument} value={instrument}>
                {instrument}
              </option>
            ))}
          </select>
        </label>

        <label className="gallery-filter">
          <span>Session</span>

          <select
            value={sessionFilter}
            onChange={(event) =>
              setSessionFilter(event.target.value)
            }
          >
            <option value="">All sessions</option>

            {sessions.map((session) => (
              <option key={session} value={session}>
                {session}
              </option>
            ))}
          </select>
        </label>

        <label className="gallery-filter">
          <span>From</span>

          <input
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(event) =>
              setDateFrom(event.target.value)
            }
          />
        </label>

        <label className="gallery-filter">
          <span>To</span>

          <input
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(event) =>
              setDateTo(event.target.value)
            }
          />
        </label>

        <label className="gallery-filter gallery-sort-filter">
          <span>Sort by</span>

          <select
            value={sortBy}
            onChange={(event) =>
              setSortBy(event.target.value as SortOption)
            }
          >
            <option value="newest-added">Newest added</option>
            <option value="oldest-added">Oldest added</option>
            <option value="newest">Newest trade date</option>
            <option value="oldest">Oldest trade date</option>
            <option value="instrument">Instrument A–Z</option>
          </select>
        </label>

        {hasActiveFilters && (
          <button
            type="button"
            className="gallery-clear-filters"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        )}

      </div>

      {/* GALLERY CONTENT */}

      {loading ? (

        <div className="gallery-empty">
          <span className="gallery-empty-icon">◌</span>

          <h3>Loading screenshot gallery</h3>

          <p>
            Retrieving your saved chart evidence.
          </p>
        </div>

      ) : error ? (

        <div className="gallery-empty">
          <h3>Something went wrong</h3>
          <p>{error}</p>
        </div>

      ) : filteredGroups.length === 0 ? (

        <div className="gallery-empty">
          <span className="gallery-empty-icon">▧</span>

          <h3>
            {groups.length === 0
              ? "No screenshots yet"
              : "No matching screenshots"}
          </h3>

          <p>
            {groups.length === 0
              ? "Add chart screenshots to a trade in Trade Journal. They will appear here automatically."
              : "Try changing your search or filters."}
          </p>

          {hasActiveFilters && (
            <button
              type="button"
              className="gallery-clear-filters"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          )}
        </div>

      ) : (

        <div className="gallery-groups">

          {filteredGroups.map((group, groupIndex) => {
            const trade = group.trade

            const instrument =
              trade?.instrument || "Unknown instrument"

            const direction =
              trade?.direction || "Trade"

            const isBuy =
              direction.toUpperCase() === "BUY"

            const isExpanded =
              expandedGroupId === group.tradeId

            const cover = group.screenshots[0]

            return (
              <article
                className={`gallery-trade-card ${
                  isExpanded ? "gallery-card-expanded" : ""
                }`}
                key={group.tradeId}
              >

                {/* COVER IMAGE */}

                <div
                  className="gallery-cover-wrapper"
                  style={
                    {
                      "--cover-index": groupIndex,
                    } as CSSProperties
                  }
                >

                  {cover && (
                    <button
                      type="button"
                      className="gallery-cover-button"
                      onClick={() =>
                        toggleGroup(group.tradeId)
                      }
                      aria-expanded={isExpanded}
                      aria-label={
                        isExpanded
                          ? `Collapse screenshots for ${instrument}`
                          : `View collection for ${instrument}`
                      }
                    >
                      <img
                        src={cover.url}
                        alt={
                          cover.caption ||
                          `${instrument} trade cover`
                        }
                      />

                      <span className="gallery-cover-overlay" />

                      <span className="gallery-cover-action">
                        {isExpanded
                          ? "Close collection"
                          : "View collection"}

                        <span aria-hidden="true">
                          {isExpanded ? "−" : "↗"}
                        </span>
                      </span>

                      <span className="gallery-thumbnail-number">
                        01
                      </span>
                    </button>
                  )}

                  {/* TRADE INFORMATION */}

                  <div className="gallery-trade-heading">

                    <div className="gallery-trade-identity">

                      <span
                        className={`gallery-direction-icon ${
                          isBuy
                            ? "gallery-buy"
                            : "gallery-sell"
                        }`}
                      >
                        {isBuy ? "↗" : "↘"}
                      </span>

                      <div className="gallery-trade-text">
                        <h3>{instrument}</h3>

                        <p>
                          {direction.toUpperCase()} ·{" "}
                          {formatDate(trade?.date ?? "")}
                        </p>
                      </div>

                    </div>

                    <span className="gallery-image-count">
                      <span aria-hidden="true">▧</span>
                      {group.screenshots.length}
                    </span>

                  </div>

                </div>

                {/* COLLAPSIBLE COLLECTION */}

                <div
                  className={`gallery-spread ${
                    isExpanded ? "gallery-spread-open" : ""
                  }`}
                  aria-hidden={!isExpanded}
                  inert={!isExpanded}
                >

                  <div className="gallery-spread-inner">

                    <div className="gallery-spread-heading">

                      <div>
                        <strong>Screenshot collection</strong>

                        <span>
                          Select an image to view it in full size.
                        </span>
                      </div>

                      <span className="gallery-spread-total">
                        {group.screenshots.length} images
                      </span>

                    </div>

                    <div className="gallery-spread-grid">

                      {group.screenshots.map((image, index) => (
                        <button
                          type="button"
                          key={image.id}
                          className="gallery-spread-item"
                          style={
                            {
                              "--spread-index": index,
                            } as CSSProperties
                          }
                          onClick={() =>
                            openImage(group, index)
                          }
                          tabIndex={isExpanded ? 0 : -1}
                          aria-label={`View screenshot ${
                            index + 1
                          } for ${instrument}`}
                        >

                          <span className="gallery-spread-image">

                            <img
                              src={image.url}
                              alt={
                                captionDrafts[image.id] ||
                                `Screenshot ${index + 1}`
                              }
                            />

                            <span className="gallery-spread-number">
                              {String(index + 1).padStart(2, "0")}
                            </span>

                          </span>

                          <span className="gallery-spread-caption">
                            {captionDrafts[image.id] ||
                              `Screenshot ${index + 1}`}
                          </span>

                        </button>
                      ))}

                    </div>

                  </div>

                </div>

              </article>
            )
          })}

        </div>
      )}

      {/* LIGHTBOX */}

      {selectedGroup && currentImage && (

        <div
          className="gallery-lightbox"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeGroup()
            }
          }}
        >

          <div
            className="gallery-lightbox-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Trade screenshot gallery"
          >

            {/* LIGHTBOX HEADER */}

            <div className="gallery-lightbox-header">

              <div>
                <span className="gallery-eyebrow">
                  TRADE EVIDENCE
                </span>

                <h3>
                  {selectedGroup.trade?.instrument || "Trade"}

                  <span>
                    {activeImageIndex + 1} /{" "}
                    {selectedGroup.screenshots.length}
                  </span>
                </h3>

                <p>
                  {formatDate(
                    selectedGroup.trade?.date ?? "",
                  )}
                </p>
              </div>

              <button
                type="button"
                className="gallery-close-button"
                onClick={closeGroup}
                aria-label="Close screenshot gallery"
              >
                ×
              </button>

            </div>

            {/* IMAGE VIEWER */}

            <div className="gallery-viewer">

              <button
                type="button"
                className="gallery-arrow"
                onClick={() =>
                  setActiveImageIndex((index) =>
                    Math.max(index - 1, 0),
                  )
                }
                disabled={activeImageIndex === 0}
                aria-label="Previous screenshot"
              >
                ‹
              </button>

              <img
                src={currentImage.url}
                alt={
                  currentCaption ||
                  `Trade screenshot ${activeImageIndex + 1}`
                }
              />

              <button
                type="button"
                className="gallery-arrow"
                onClick={() =>
                  setActiveImageIndex((index) =>
                    Math.min(
                      index + 1,
                      selectedGroup.screenshots.length - 1,
                    ),
                  )
                }
                disabled={
                  activeImageIndex ===
                  selectedGroup.screenshots.length - 1
                }
                aria-label="Next screenshot"
              >
                ›
              </button>

            </div>

            {/* IMAGE DETAILS AND CAPTION EDITOR */}

            <div className="gallery-image-details">

              <div className="gallery-caption-editor">
                <label htmlFor="gallery-caption-input">
                  Screenshot caption
                </label>

                <input
                  id="gallery-caption-input"
                  className="gallery-caption-input"
                  value={currentCaption}
                  onChange={(event) =>
                    handleCaptionChange(
                      currentImage,
                      event.target.value,
                    )
                  }
                  placeholder="Add a caption..."
                  maxLength={250}
                />

                <span
                  className={`gallery-caption-status gallery-caption-${captionStatuses[currentImage.id] ?? "idle"}`}
                  aria-live="polite"
                >
                  {captionStatuses[currentImage.id] === "saving"
                    ? "Saving..."
                    : captionStatuses[currentImage.id] === "saved"
                      ? "Saved"
                      : captionStatuses[currentImage.id] === "error"
                        ? "Couldn't save. Try editing again."
                        : "Changes save automatically"}
                </span>

                <span>
                  Added{" "}
                  {formatAdded(
                    new Date(currentImage.createdAt).getTime(),
                  )}
                </span>
              </div>

              <span className="gallery-image-position">
                {activeImageIndex + 1} of{" "}
                {selectedGroup.screenshots.length}
              </span>

            </div>

            {/* FILMSTRIP */}

            <div className="gallery-filmstrip">

              {selectedGroup.screenshots.map((image, index) => (
                <button
                  type="button"
                  key={image.id}
                  className={
                    index === activeImageIndex
                      ? "gallery-filmstrip-item gallery-filmstrip-active"
                      : "gallery-filmstrip-item"
                  }
                  onClick={() =>
                    setActiveImageIndex(index)
                  }
                  aria-label={`Select screenshot ${index + 1}`}
                >
                  <img src={image.url} alt="" />
                </button>
              ))}

            </div>

          </div>

        </div>
      )}

    </section>
  )
}