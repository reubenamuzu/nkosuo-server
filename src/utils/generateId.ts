import crypto from 'crypto'

function randomChars(chars: string, length: number): string {
  const bytes = crypto.randomBytes(length * 2)
  let result = ''
  for (let i = 0; i < bytes.length && result.length < length; i++) {
    const idx = bytes[i] % chars.length
    result += chars[idx]
  }
  return result
}

const UPPER_ALPHANUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const DIGITS = '0123456789'

export function generateGroupId(): string {
  return `GRP-${randomChars(UPPER_ALPHANUM, 4)}`
}

export function generateOrderId(): string {
  const year = new Date().getFullYear()
  return `NKS-${year}-${randomChars(DIGITS, 4)}`
}

export function generateOTP(): string {
  return randomChars(DIGITS, 6)
}

export function generateInviteCode(): string {
  return randomChars(UPPER_ALPHANUM, 6)
}
