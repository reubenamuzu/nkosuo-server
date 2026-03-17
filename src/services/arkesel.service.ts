import axios from 'axios'
import { toInternational } from '../utils/phone'

const BASE_URL = 'https://sms.arkesel.com/sms/api'
const SENDER = process.env.ARKESEL_SENDER_ID || 'Nkosuo-susu'

async function sendSMS(phone: string, message: string): Promise<void> {
  if (!process.env.ARKESEL_API_KEY) {
    throw new Error('Arkesel error: ARKESEL_API_KEY is not set')
  }

  const to = toInternational(phone)
  const res = await axios.get(BASE_URL, {
    params: {
      action: 'send-sms',
      api_key: process.env.ARKESEL_API_KEY,
      to,
      from: SENDER,
      sms: message,
    },
  })

  // Arkesel always returns HTTP 200 — check body for actual status
  const status = String(res.data?.status || '').toLowerCase()
  const code = String(res.data?.code || '').toLowerCase()
  const messageText = String(res.data?.message || '')
  const isSuccess = status === 'success' || code === 'ok' || /successfully sent/i.test(messageText)
  if (!isSuccess) {
    console.error('[Arkesel] SMS failed:', JSON.stringify(res.data))
    throw new Error(`Arkesel error: ${messageText || JSON.stringify(res.data)}`)
  }

  console.log(`[Arkesel] SMS accepted for ${to}: ${JSON.stringify(res.data)}`)
}

export async function sendOTP(phone: string, otp: string, name?: string): Promise<void> {
  const recipient = name?.trim() || 'there'
  const message = `Hi ${recipient}, your Nkosuo OTP is ${otp}. It expires in 10 minutes. Do not share this code. - Nkosuo Susu`
  await sendSMS(phone, message)
}

export async function sendContributionReminder(
  phone: string,
  name: string,
  group: string,
  amount: number,
  date: string
): Promise<void> {
  const message = `Hi ${name}, your ${group} contribution of GH¢${amount} is due on ${date}. Open Nkosuo to pay. - Nkosuo Susu`
  await sendSMS(phone, message)
}

export async function sendContributionConfirmed(
  phone: string,
  name: string,
  group: string,
  amount: number
): Promise<void> {
  const message = `Hi ${name}, your GH¢${amount} contribution to ${group} is confirmed. Thank you! - Nkosuo Susu`
  await sendSMS(phone, message)
}

export async function sendPayoutReceived(
  phone: string,
  name: string,
  amount: number,
  group: string
): Promise<void> {
  const message = `Congratulations ${name}! Your GH¢${amount} payout from ${group} has been sent to your MoMo. - Nkosuo Susu`
  await sendSMS(phone, message)
}

export async function sendOverdueWarning(
  phone: string,
  name: string,
  group: string,
  days: number
): Promise<void> {
  const message = `Hi ${name}, your ${group} contribution is ${days} day(s) overdue. Please pay to stay active. - Nkosuo Susu`
  await sendSMS(phone, message)
}

export async function sendWelcomeToGroup(
  phone: string,
  name: string,
  group: string,
  amount: number,
  frequency: string
): Promise<void> {
  const message = `Hi ${name}, you joined ${group} on Nkosuo. Contribute GH¢${amount} ${frequency}. - Nkosuo Susu`
  await sendSMS(phone, message)
}
