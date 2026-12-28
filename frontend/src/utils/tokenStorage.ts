const TOKEN_KEY = 'mavryq_access_token'

/**
 * Thin wrapper around localStorage for the JWT access token. Centralized
 * here so the storage key and mechanism only need to change in one place.
 */
export const tokenStorage = {
  get(): string | null {
    return localStorage.getItem(TOKEN_KEY)
  },
  set(token: string): void {
    localStorage.setItem(TOKEN_KEY, token)
  },
  clear(): void {
    localStorage.removeItem(TOKEN_KEY)
  },
}
