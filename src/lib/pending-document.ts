const DATABASE_NAME = 'cramdesk-pending-upload'
const STORE_NAME = 'files'
const FILE_KEY = 'document'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function withStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode)
    const request = operation(transaction.objectStore(STORE_NAME))
    let result: T
    request.onsuccess = () => { result = request.result }
    request.onerror = () => reject(request.error)
    transaction.oncomplete = () => { database.close(); resolve(result) }
    transaction.onabort = () => { database.close(); reject(transaction.error) }
    transaction.onerror = () => { database.close(); reject(transaction.error) }
  })
}

export function savePendingDocument(file: File) {
  return withStore('readwrite', store => store.put(file, FILE_KEY)).then(key => {
    try { localStorage.removeItem('cramdesk-pending-owner') } catch {}
    return key
  })
}

export function loadPendingDocument(): Promise<File | undefined> {
  return withStore('readonly', store => store.get(FILE_KEY))
}

// sessionStorage is tab-specific. Only offer a deferred import on this browser
// to the same newly registered account, and still wait for manual confirmation.
export function rememberPendingOwner(userId: string) {
  try {
    localStorage.setItem('cramdesk-pending-owner', JSON.stringify({ userId, expires: Date.now() + 86400000 }))
  } catch {}
}

export function hasPendingUpload(userId: string) {
  try {
    const saved = localStorage.getItem('cramdesk-pending-owner')
    if (saved) {
      const owner = JSON.parse(saved)
      return owner.userId === userId && owner.expires > Date.now()
    }
  } catch {}
  try { return sessionStorage.getItem('processPendingDocument') === 'true' } catch { return false }
}

export function clearPendingDocument() {
  try { localStorage.removeItem('cramdesk-pending-owner') } catch {}
  return withStore('readwrite', store => store.delete(FILE_KEY))
}
