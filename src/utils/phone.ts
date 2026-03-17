// Convert Ghana local format (0XXXXXXXXX) to international (233XXXXXXXXX)
export function toInternational(phone: string): string {
  const clean = phone.replace(/\s+/g, '')
  if (clean.startsWith('0')) return `233${clean.slice(1)}`
  if (clean.startsWith('+233')) return clean.slice(1)
  if (clean.startsWith('233')) return clean
  return clean
}

// Convert international back to local (0XXXXXXXXX)
export function toLocal(phone: string): string {
  const clean = phone.replace(/\s+/g, '')
  if (clean.startsWith('233')) return `0${clean.slice(3)}`
  if (clean.startsWith('+233')) return `0${clean.slice(4)}`
  return clean
}
