export const JWT_EXPIRES_IN = '15m'
export const JWT_REFRESH_EXPIRES_IN = '30d'
export const OTP_EXPIRES_IN = 10 * 60 // 10 minutes in seconds

export const PLANS = {
  free: { maxGroups: 1, maxMembers: 10, smsPerMonth: 0 },
  starter: { maxGroups: 3, maxMembers: 20, smsPerMonth: 50 },
  pro: { maxGroups: 999, maxMembers: 999, smsPerMonth: 200 },
  business: { maxGroups: 999, maxMembers: 999, smsPerMonth: 999 },
}

export const AI_TOKEN_LIMITS = {
  chat: 500,
  report: 800,
  insight: 150,
  prediction: 600,
  groupSetup: 300,
  anomaly: 600,
  payoutOrder: 400,
}

export const AI_DAILY_LIMITS = {
  chat: 50,
  report: 5,
  insight: 1,
  prediction: 3,
  anomaly: 10,
}
