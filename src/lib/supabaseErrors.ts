export type SupabaseFailureKind =
  | 'network'
  | 'invalid_credentials'
  | 'authentication'
  | 'permission'
  | 'missing_table'
  | 'missing_column'
  | 'relationship'
  | 'configuration'
  | 'query'
  | 'unexpected'

export interface SupabaseErrorInfo {
  code?: string
  message: string
  details?: string
  hint?: string
  status?: number
}

export interface DataLoadError {
  kind: SupabaseFailureKind
  table?: string
}

const errorInfo = (error: unknown): SupabaseErrorInfo => {
  if (typeof error !== 'object' || error === null) {
    return { message: String(error) }
  }
  const value = error as Record<string, unknown>
  return {
    code: typeof value.code === 'string' ? value.code : undefined,
    message: typeof value.message === 'string' ? value.message : String(error),
    details: typeof value.details === 'string' ? value.details : undefined,
    hint: typeof value.hint === 'string' ? value.hint : undefined,
    status: typeof value.status === 'number' ? value.status : undefined,
  }
}

export function classifySupabaseError(error: unknown): SupabaseFailureKind {
  const { code, message, status } = errorInfo(error)
  const text = message.toLowerCase()

  if (code === 'PGRST301' || /invalid api key|invalid apikey/.test(text)) return 'invalid_credentials'
  if (code === '42P01' || code === 'PGRST205' || /relation .* does not exist|table .* not found/.test(text)) return 'missing_table'
  if (code === '42703' || code === 'PGRST204' || /column .* does not exist|could not find .* column/.test(text)) return 'missing_column'
  if (code === 'PGRST200' || code === 'PGRST201' || /relationship .* not found|could not find a relationship/.test(text)) return 'relationship'
  if (status === 401 || /jwt|invalid claim|session.*expired|token.*expired|not authenticated/.test(text)) return 'authentication'
  if (code === '42501' || status === 403 || /permission denied|row-level security|row level security/.test(text)) return 'permission'
  if (
    error instanceof TypeError ||
    /failed to fetch|fetch failed|network error|network request|connection refused|timed? out|timeout/.test(text)
  ) return 'network'
  if (/supabase belum dikonfigurasi|configuration/.test(text)) return 'configuration'
  if (typeof error === 'object' && error !== null && 'code' in error) return 'query'
  return 'unexpected'
}

export class SupabaseDataError extends Error {
  readonly kind: SupabaseFailureKind
  readonly table?: string
  readonly original: unknown

  constructor(error: unknown, table?: string) {
    const info = errorInfo(error)
    super(info.message)
    this.name = 'SupabaseDataError'
    this.kind = classifySupabaseError(error)
    this.table = table
    this.original = error
  }
}

export function dataLoadError(error: unknown): DataLoadError {
  if (error instanceof SupabaseDataError) {
    return { kind: error.kind, table: error.table }
  }
  return { kind: classifySupabaseError(error) }
}

export function supabaseErrorMessage(kind: SupabaseFailureKind): string {
  switch (kind) {
    case 'network': return 'Koneksi internet atau server Supabase tidak dapat dijangkau.'
    case 'invalid_credentials': return 'Konfigurasi kunci API Supabase tidak valid.'
    case 'authentication': return 'Sesi login tidak valid atau telah berakhir.'
    case 'permission': return 'Akun ini tidak memiliki izin untuk membaca data.'
    case 'missing_table':
    case 'missing_column':
    case 'relationship': return 'Struktur database belum sesuai dengan versi aplikasi.'
    case 'configuration': return 'Supabase belum dikonfigurasi untuk aplikasi ini.'
    case 'query':
    case 'unexpected': return 'Server gagal membaca data. Silakan coba lagi.'
  }
}

export function logSupabaseError(context: string, error: unknown): void {
  if (!import.meta.env.DEV) return
  const info = errorInfo(error)
  console.error(`[supabase] ${context}`, {
    code: info.code,
    message: info.message,
    details: info.details,
    hint: info.hint,
    status: info.status,
  })
}
