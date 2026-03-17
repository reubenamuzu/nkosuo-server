import Anthropic from '@anthropic-ai/sdk'
import { AI_TOKEN_LIMITS, AI_DAILY_LIMITS } from '../config/constants'
import { AIUsage, AIFeature } from '../models/AIUsage.model'
import { Group } from '../models/Group.model'
import { Contribution } from '../models/Contribution.model'
import { User } from '../models/User.model'
import { Types } from 'mongoose'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export async function callClaude(
  userId: string,
  system: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
  feature: AIFeature
): Promise<string> {
  const maxTokens = AI_TOKEN_LIMITS[feature]

  const response = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: maxTokens,
    system,
    messages,
  })

  const tokensUsed = response.usage.input_tokens + response.usage.output_tokens

  await AIUsage.create({
    user: userId,
    feature,
    tokensUsed,
    date: startOfDay(new Date()),
  })

  const block = response.content[0]
  if (block.type !== 'text') throw new Error('Unexpected response type from Claude')
  return block.text
}

export async function checkDailyLimit(userId: string, feature: AIFeature): Promise<boolean> {
  const limit = AI_DAILY_LIMITS[feature as keyof typeof AI_DAILY_LIMITS]
  if (limit === undefined) return true

  const today = startOfDay(new Date())
  const count = await AIUsage.countDocuments({
    user: userId,
    feature,
    date: today,
  })
  return count < limit
}

// ─── AI Feature Functions ─────────────────────────────────────────────────────

export async function aiChat(
  userId: string,
  messages: { role: 'user' | 'assistant'; content: string }[]
): Promise<string> {
  const user = await User.findById(userId).select('fullName subscription')
  const system = `You are SusuAI, an intelligent financial assistant embedded in Nkosuo — a digital susu (group savings) platform built for Ghana.
You help users understand their group savings, track contributions, plan finances, and make better money decisions.
User: ${user?.fullName || 'Member'}
Subscription: ${user?.subscription.plan || 'free'}
Always be warm, culturally aware, and respond in a helpful and concise manner.
If asked about specific group data, remind the user to provide group details.
Never make up financial data — only work with what the user provides.`

  return callClaude(userId, system, messages.slice(-10), 'chat')
}

export async function aiGroupReport(
  userId: string,
  groupId: string
): Promise<{
  summary: string
  healthScore: number
  topContributors: string[]
  lateMembers: string[]
  recommendations: string[]
}> {
  const group = await Group.findById(groupId).populate('members.user', 'fullName phone')
  if (!group) throw new Error('Group not found')

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const contributions = await Contribution.find({
    group: groupId,
    createdAt: { $gte: thirtyDaysAgo },
  }).populate('member', 'fullName')

  const system = `You are SusuAI, a financial analyst for Nkosuo, a Ghanaian group savings platform.
Analyze the group data provided and return a JSON object with:
- summary: brief group health summary (string)
- healthScore: 0–100 score (number)
- topContributors: array of member names who paid on time consistently (string[])
- lateMembers: array of member names who were late or missed (string[])
- recommendations: 2–4 actionable recommendations for the admin (string[])
Return ONLY valid JSON, no markdown.`

  const groupData = {
    name: group.name,
    model: group.model,
    memberCount: group.members.filter((m) => m.status === 'active').length,
    contributionAmount: group.contribution.amount,
    frequency: group.contribution.frequency,
    recentContributions: contributions.map((c) => ({
      member: (c.member as unknown as { fullName: string }).fullName,
      amount: c.amount,
      status: c.status,
      wasLate: c.wasLate,
      daysLate: c.daysLate,
      period: c.period,
    })),
  }

  const raw = await callClaude(
    userId,
    system,
    [{ role: 'user', content: JSON.stringify(groupData) }],
    'report'
  )
  return JSON.parse(raw)
}

export async function aiInsight(userId: string, groupId: string): Promise<string> {
  const group = await Group.findById(groupId).select('name model contribution members status')
  if (!group) throw new Error('Group not found')

  const system = `You are SusuAI. Generate a single motivational or actionable insight (1–2 sentences max) for a susu group member. Be specific, positive, and culturally relevant to Ghana.`

  const userMsg = `Group: ${group.name}, Model: ${group.model}, Members: ${group.members.filter((m) => m.status === 'active').length}, Contribution: GH¢${group.contribution.amount} ${group.contribution.frequency}`

  return callClaude(userId, system, [{ role: 'user', content: userMsg }], 'insight')
}

export async function aiPaymentPrediction(
  userId: string,
  groupId: string
): Promise<{
  predictions: Array<{ memberId: string; memberName: string; likelihood: number; reason: string }>
  groupOnTimeRate: number
}> {
  const group = await Group.findById(groupId).populate('members.user', 'fullName _id')
  if (!group) throw new Error('Group not found')

  const contributions = await Contribution.find({ group: groupId })
    .populate('member', 'fullName _id')
    .sort({ createdAt: -1 })
    .limit(100)

  const system = `You are SusuAI. Analyze contribution history and predict payment likelihood for the next cycle.
Return ONLY valid JSON: { predictions: [{ memberId, memberName, likelihood (0–100), reason }], groupOnTimeRate (0–100) }`

  const data = {
    members: group.members
      .filter((m) => m.status === 'active')
      .map((m) => ({
        id: (m.user as unknown as { _id: Types.ObjectId; fullName: string })._id,
        name: (m.user as unknown as { _id: Types.ObjectId; fullName: string }).fullName,
      })),
    history: contributions.map((c) => ({
      memberId: (c.member as unknown as { _id: Types.ObjectId })._id,
      status: c.status,
      wasLate: c.wasLate,
      daysLate: c.daysLate,
      period: c.period,
    })),
  }

  const raw = await callClaude(
    userId,
    system,
    [{ role: 'user', content: JSON.stringify(data) }],
    'prediction'
  )
  return JSON.parse(raw)
}

export async function aiGroupSetup(
  userId: string,
  userInput: string
): Promise<{
  name: string
  model: string
  contributionAmount: number
  frequency: string
  maxMembers: number
  description: string
}> {
  const system = `You are SusuAI helping a Ghanaian user set up a susu savings group on Nkosuo.
Based on their description, suggest optimal group settings.
Return ONLY valid JSON: { name, model (rotating|goal|investment|individual), contributionAmount (number in GH¢), frequency (daily|weekly|monthly|flexible), maxMembers (number), description (string) }`

  const raw = await callClaude(
    userId,
    system,
    [{ role: 'user', content: userInput }],
    'groupSetup'
  )
  return JSON.parse(raw)
}

export async function aiAnomalyDetection(
  userId: string,
  groupId: string
): Promise<{
  anomalies: Array<{ type: string; description: string; severity: 'low' | 'medium' | 'high'; memberId?: string }>
  overallRisk: 'low' | 'medium' | 'high'
}> {
  const contributions = await Contribution.find({ group: groupId })
    .populate('member', 'fullName _id')
    .sort({ createdAt: -1 })
    .limit(200)

  const payouts = await Contribution.find({ group: groupId, status: 'confirmed' }).countDocuments()

  const system = `You are SusuAI fraud and anomaly detection system for a Ghanaian susu group.
Analyze the contribution patterns and flag any suspicious or anomalous activity.
Return ONLY valid JSON: { anomalies: [{ type, description, severity (low|medium|high), memberId? }], overallRisk (low|medium|high) }`

  const data = {
    contributions: contributions.map((c) => ({
      memberId: (c.member as unknown as { _id: Types.ObjectId })._id,
      memberName: (c.member as unknown as { fullName: string }).fullName,
      amount: c.amount,
      status: c.status,
      wasLate: c.wasLate,
      daysLate: c.daysLate,
      period: c.period,
      paymentMethod: c.paymentMethod,
      createdAt: c.createdAt,
    })),
    totalConfirmed: payouts,
  }

  const raw = await callClaude(
    userId,
    system,
    [{ role: 'user', content: JSON.stringify(data) }],
    'anomaly'
  )
  return JSON.parse(raw)
}

export async function aiPayoutOrder(
  userId: string,
  groupId: string
): Promise<{
  suggestedOrder: Array<{ memberId: string; memberName: string; position: number; reason: string }>
  explanation: string
}> {
  const group = await Group.findById(groupId).populate('members.user', 'fullName _id')
  if (!group) throw new Error('Group not found')

  const contributions = await Contribution.find({ group: groupId })
    .populate('member', 'fullName _id')
    .sort({ createdAt: -1 })

  const system = `You are SusuAI suggesting a fair payout order for a rotating susu group.
Consider contribution history, punctuality, and fairness.
Return ONLY valid JSON: { suggestedOrder: [{ memberId, memberName, position (1-based), reason }], explanation }`

  const data = {
    members: group.members
      .filter((m) => m.status === 'active')
      .map((m) => ({
        id: (m.user as unknown as { _id: Types.ObjectId; fullName: string })._id,
        name: (m.user as unknown as { _id: Types.ObjectId; fullName: string }).fullName,
        currentPosition: m.position,
      })),
    contributions: contributions.map((c) => ({
      memberId: (c.member as unknown as { _id: Types.ObjectId })._id,
      status: c.status,
      wasLate: c.wasLate,
      daysLate: c.daysLate,
      period: c.period,
    })),
  }

  const raw = await callClaude(
    userId,
    system,
    [{ role: 'user', content: JSON.stringify(data) }],
    'payoutOrder'
  )
  return JSON.parse(raw)
}
