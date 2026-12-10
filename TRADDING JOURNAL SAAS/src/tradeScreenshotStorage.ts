const DB_NAME = "tradding-journal-screenshots"
const DB_VERSION = 1
const STORE_NAME = "screenshots"

export type TradeScreenshot = {
  id: string
  tradeId: string
  caption: string
  order: number
  createdAt: string
}

type StoredScreenshot = TradeScreenshot & {
  blob: Blob
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Browser screenshot storage is unavailable."))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const database = request.result

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, {
          keyPath: "id",
        })

        store.createIndex("tradeId", "tradeId", {
          unique: false,
        })
      }
    }

    request.onsuccess = () => resolve(request.result)

    request.onerror = () =>
      reject(
        request.error ??
          new Error("Unable to open screenshot storage."),
      )
  })
}

export async function saveTradeScreenshot(
  tradeId: string,
  file: File,
  caption: string,
  order: number,
  existingId?: string,
): Promise<TradeScreenshot> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file.")
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Each screenshot must be 10 MB or smaller.")
  }

  const database = await openDatabase()

  try {
    const existing = existingId
      ? await new Promise<StoredScreenshot | undefined>(
          (resolve, reject) => {
            const transaction = database.transaction(
              STORE_NAME,
              "readonly",
            )

            const request = transaction
              .objectStore(STORE_NAME)
              .get(existingId)

            request.onsuccess = () => resolve(request.result)

            request.onerror = () =>
              reject(
                request.error ??
                  new Error("Unable to retrieve existing screenshot."),
              )
          },
        )
      : undefined

    const screenshot: StoredScreenshot = {
      id: existingId ?? crypto.randomUUID(),
      tradeId,
      blob: file,
      caption,
      order,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    }

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        STORE_NAME,
        "readwrite",
      )

      transaction.objectStore(STORE_NAME).put(screenshot)

      transaction.oncomplete = () => resolve()

      transaction.onerror = () =>
        reject(
          transaction.error ?? new Error("Unable to save screenshot."),
        )

      transaction.onabort = () =>
        reject(
          transaction.error ?? new Error("Screenshot save was cancelled."),
        )
    })

    return {
      id: screenshot.id,
      tradeId: screenshot.tradeId,
      caption: screenshot.caption,
      order: screenshot.order,
      createdAt: screenshot.createdAt,
    }
  } finally {
    database.close()
  }
}

export async function updateTradeScreenshotCaption(
  screenshotId: string,
  caption: string,
): Promise<TradeScreenshot> {
  const database = await openDatabase()

  try {
    return await new Promise<TradeScreenshot>((resolve, reject) => {
      const transaction = database.transaction(
        STORE_NAME,
        "readwrite",
      )

      const store = transaction.objectStore(STORE_NAME)
      const request = store.get(screenshotId)

      let updatedRecord: TradeScreenshot | null = null
      let missingRecord = false

      request.onsuccess = () => {
        const record = request.result as
          | StoredScreenshot
          | undefined

        if (!record) {
          missingRecord = true
          transaction.abort()
          return
        }

        record.caption = caption

        updatedRecord = {
          id: record.id,
          tradeId: record.tradeId,
          caption: record.caption,
          order: record.order,
          createdAt: record.createdAt,
        }

        store.put(record)
      }

      transaction.oncomplete = () => {
        if (updatedRecord) {
          resolve(updatedRecord)
        } else {
          reject(new Error("Unable to update screenshot caption."))
        }
      }

      transaction.onerror = () => {
        reject(
          transaction.error ??
            new Error("Unable to save screenshot caption."),
        )
      }

      transaction.onabort = () => {
        reject(
          missingRecord
            ? new Error("Screenshot could not be found.")
            : transaction.error ??
                new Error("Caption update was cancelled."),
        )
      }
    })
  } finally {
    database.close()
  }
}

export async function getTradeScreenshots(
  tradeId: string,
): Promise<TradeScreenshot[]> {
  const database = await openDatabase()

  try {
    const records = await new Promise<StoredScreenshot[]>(
      (resolve, reject) => {
        const transaction = database.transaction(
          STORE_NAME,
          "readonly",
        )

        const request = transaction
          .objectStore(STORE_NAME)
          .index("tradeId")
          .getAll(tradeId)

        request.onsuccess = () => resolve(request.result)

        request.onerror = () =>
          reject(
            request.error ?? new Error("Unable to load screenshots."),
          )
      },
    )

    return records
      .sort((a, b) => a.order - b.order)
      .map(({ id, tradeId, caption, order, createdAt }) => ({
        id,
        tradeId,
        caption,
        order,
        createdAt,
      }))
  } finally {
    database.close()
  }
}

export async function getAllTradeScreenshots(): Promise<
  TradeScreenshot[]
> {
  const database = await openDatabase()

  try {
    const records = await new Promise<StoredScreenshot[]>(
      (resolve, reject) => {
        const transaction = database.transaction(
          STORE_NAME,
          "readonly",
        )

        const request = transaction
          .objectStore(STORE_NAME)
          .getAll()

        request.onsuccess = () => resolve(request.result)

        request.onerror = () =>
          reject(
            request.error ?? new Error("Unable to load all screenshots."),
          )
      },
    )

    return records
      .map(({ id, tradeId, caption, order, createdAt }) => ({
        id,
        tradeId,
        caption,
        order,
        createdAt,
      }))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime(),
      )
  } finally {
    database.close()
  }
}

export async function getScreenshotBlob(
  screenshotId: string,
): Promise<Blob | null> {
  const database = await openDatabase()

  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const transaction = database.transaction(
        STORE_NAME,
        "readonly",
      )

      const request = transaction
        .objectStore(STORE_NAME)
        .get(screenshotId)

      request.onsuccess = () => {
        resolve(
          (request.result as StoredScreenshot | undefined)?.blob ?? null,
        )
      }

      request.onerror = () =>
        reject(
          request.error ?? new Error("Unable to load screenshot image."),
        )
    })
  } finally {
    database.close()
  }
}

export async function deleteTradeScreenshot(
  screenshotId: string,
): Promise<void> {
  const database = await openDatabase()

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        STORE_NAME,
        "readwrite",
      )

      transaction.objectStore(STORE_NAME).delete(screenshotId)

      transaction.oncomplete = () => resolve()

      transaction.onerror = () =>
        reject(
          transaction.error ?? new Error("Unable to delete screenshot."),
        )

      transaction.onabort = () =>
        reject(
          transaction.error ??
            new Error("Screenshot deletion was cancelled."),
        )
    })
  } finally {
    database.close()
  }
}

export async function deleteAllTradeScreenshots(
  tradeId: string,
): Promise<void> {
  const screenshots = await getTradeScreenshots(tradeId)

  await Promise.all(
    screenshots.map((screenshot) =>
      deleteTradeScreenshot(screenshot.id),
    ),
  )
}