const DATABASE_NAME = 'lucky-blossom-display'
const STORE_NAME = 'background-music'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Không mở được kho nhạc nền.'))
  })
}

export async function saveDisplayMusic(eventId: string, file: File) {
  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).put(file, eventId)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Không lưu được nhạc nền.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Không lưu được nhạc nền.'))
    })
  } finally {
    database.close()
  }
}

export async function getDisplayMusic(eventId: string): Promise<Blob | null> {
  const database = await openDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(eventId)
      request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null)
      request.onerror = () => reject(request.error ?? new Error('Không tải được nhạc nền.'))
    })
  } finally {
    database.close()
  }
}

export async function removeDisplayMusic(eventId: string) {
  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).delete(eventId)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Không gỡ được nhạc nền.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Không gỡ được nhạc nền.'))
    })
  } finally {
    database.close()
  }
}
