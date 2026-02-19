import jwt from 'jsonwebtoken'
import { cookies } from 'next/headers'

const JWT_SECRET = process.env.JWT_SECRET || 'litsuite-admin-secret-2026'
const COOKIE_NAME = 'admin_token'

// Hardcoded credentials as specified
const VALID_CREDENTIALS = {
  email: 'alex@truephonetics.com',
  password: 'Alexander',
}

export function verifyCredentials(email: string, password: string): boolean {
  return email === VALID_CREDENTIALS.email && password === VALID_CREDENTIALS.password
}

export function createToken(email: string): string {
  return jwt.sign({ email, role: 'admin' }, JWT_SECRET, { expiresIn: '24h' })
}

export function verifyToken(token: string): { email: string; role: string } | null {
  try {
    return jwt.verify(token, JWT_SECRET) as { email: string; role: string }
  } catch {
    return null
  }
}

export async function getSession(): Promise<{ email: string; role: string } | null> {
  const cookieStore = cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value
  if (!token) return null
  return verifyToken(token)
}

export { COOKIE_NAME }
