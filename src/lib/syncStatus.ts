export type SyncStatus = 'local' | 'connected' | 'syncing' | 'offline' | 'failed' | 'pending'

type Listener = (status: SyncStatus, detail: string | null) => void

let status: SyncStatus = 'local'
let detail: string | null = null
const listeners = new Set<Listener>()

export const syncStatus = {
  get: () => ({ status, detail }),
  set(next: SyncStatus, nextDetail: string | null = null) {
    status = next
    detail = nextDetail
    listeners.forEach((listener) => listener(status, detail))
  },
  subscribe(listener: Listener) {
    listeners.add(listener)
    listener(status, detail)
    return () => listeners.delete(listener)
  },
}
