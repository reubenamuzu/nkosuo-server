import axios from 'axios'
import crypto from 'crypto'

const BASE_URL = 'https://api.paystack.co'

function getHeaders(): Record<string, string> {
  const key = process.env.PAYSTACK_SECRET_KEY
  if (!key) throw new Error('PAYSTACK_SECRET_KEY not configured')
  return {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  }
}

interface InitTransactionParams {
  email: string
  amount: number // in pesewas
  reference: string
  metadata?: Record<string, unknown>
  callbackUrl?: string
}

interface TransferRecipientParams {
  type: string
  name: string
  accountNumber: string
  bankCode: string
}

interface InitiateTransferParams {
  amount: number
  recipient: string
  reason: string
  reference: string
}

interface SubscriptionPlanParams {
  name: string
  interval: 'daily' | 'weekly' | 'monthly' | 'annually'
  amount: number
}

interface CreateSubscriptionParams {
  customerId: string
  planCode: string
  authorization: string
}

export async function initializeTransaction(params: InitTransactionParams): Promise<{
  authorizationUrl: string
  accessCode: string
  reference: string
}> {
  const res = await axios.post(
    `${BASE_URL}/transaction/initialize`,
    {
      email: params.email,
      amount: params.amount,
      reference: params.reference,
      metadata: params.metadata,
      callback_url: params.callbackUrl,
    },
    { headers: getHeaders() }
  )
  return {
    authorizationUrl: res.data.data.authorization_url,
    accessCode: res.data.data.access_code,
    reference: res.data.data.reference,
  }
}

export async function verifyTransaction(reference: string): Promise<Record<string, unknown>> {
  const res = await axios.get(`${BASE_URL}/transaction/verify/${reference}`, {
    headers: getHeaders(),
  })
  return res.data.data
}

export async function createTransferRecipient(params: TransferRecipientParams): Promise<string> {
  const res = await axios.post(
    `${BASE_URL}/transferrecipient`,
    {
      type: params.type,
      name: params.name,
      account_number: params.accountNumber,
      bank_code: params.bankCode,
      currency: 'GHS',
    },
    { headers: getHeaders() }
  )
  return res.data.data.recipient_code
}

export async function initiateTransfer(params: InitiateTransferParams): Promise<string> {
  const res = await axios.post(
    `${BASE_URL}/transfer`,
    {
      source: 'balance',
      amount: params.amount,
      recipient: params.recipient,
      reason: params.reason,
      reference: params.reference,
    },
    { headers: getHeaders() }
  )
  return res.data.data.transfer_code
}

export async function verifyTransfer(transferCode: string): Promise<Record<string, unknown>> {
  const res = await axios.get(`${BASE_URL}/transfer/${transferCode}`, {
    headers: getHeaders(),
  })
  return res.data.data
}

export async function createSubscriptionPlan(params: SubscriptionPlanParams): Promise<string> {
  const res = await axios.post(
    `${BASE_URL}/plan`,
    {
      name: params.name,
      interval: params.interval,
      amount: params.amount,
    },
    { headers: getHeaders() }
  )
  return res.data.data.plan_code
}

export async function createSubscription(params: CreateSubscriptionParams): Promise<string> {
  const res = await axios.post(
    `${BASE_URL}/subscription`,
    {
      customer: params.customerId,
      plan: params.planCode,
      authorization: params.authorization,
    },
    { headers: getHeaders() }
  )
  return res.data.data.subscription_code
}

export async function disableSubscription(
  subscriptionCode: string,
  token: string
): Promise<void> {
  await axios.post(
    `${BASE_URL}/subscription/disable`,
    { code: subscriptionCode, token },
    { headers: getHeaders() }
  )
}

export function verifyWebhookSignature(body: Buffer, signature: string): boolean {
  const key = process.env.PAYSTACK_SECRET_KEY
  if (!key) return false
  const hash = crypto.createHmac('sha512', key).update(body).digest('hex')
  return hash === signature
}

// MoMo bank codes for Ghana
export const MOMO_BANK_CODES = {
  MTN: 'MTN',
  Telecel: 'VDF',
  AirtelTigo: 'ATL',
}
