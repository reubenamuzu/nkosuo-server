import { Request, Response } from 'express'
import { z } from 'zod'
import { Group } from '../models/Group.model'
import { User } from '../models/User.model'
import { Contribution } from '../models/Contribution.model'
import { PLANS } from '../config/constants'
import { success, error } from '../utils/response'
import * as arkesel from '../services/arkesel.service'

const createGroupSchema = z.object({
  name: z.string().min(3).max(100),
  description: z.string().max(500).optional(),
  model: z.enum(['rotating', 'goal', 'investment', 'individual']),
  contributionAmount: z.number().positive(),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'flexible']),
  maxMembers: z.number().int().min(2).max(999).optional(),
  goal: z
    .object({
      targetAmount: z.number().positive(),
      deadline: z.string().optional(),
    })
    .optional(),
})

export async function createGroup(req: Request, res: Response): Promise<void> {
  const parsed = createGroupSchema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }

  const user = await User.findById(req.userId).select('subscription')
  if (!user) {
    error(res, 'User not found', 404)
    return
  }

  const planLimits = PLANS[user.subscription.plan]
  const existingGroupCount = await Group.countDocuments({
    'members.user': req.userId,
    'members.status': 'active',
    status: { $in: ['active', 'paused'] },
  })

  if (existingGroupCount >= planLimits.maxGroups) {
    error(res, `Your ${user.subscription.plan} plan allows a maximum of ${planLimits.maxGroups} group(s). Upgrade to create more.`, 403)
    return
  }

  const { name, description, model, contributionAmount, frequency, maxMembers, goal } = parsed.data

  const groupData: Record<string, unknown> = {
    name,
    description,
    model,
    admin: req.userId,
    members: [{ user: req.userId, position: 1, status: 'active', joinedAt: new Date() }],
    contribution: { amount: contributionAmount, frequency },
    maxMembers: maxMembers || planLimits.maxMembers,
  }

  if (goal) {
    groupData.goal = {
      targetAmount: goal.targetAmount,
      deadline: goal.deadline ? new Date(goal.deadline) : undefined,
      currentAmount: 0,
    }
  }

  const group = await Group.create(groupData)
  success(res, group, 'Group created', 201)
}

export async function getMyGroups(req: Request, res: Response): Promise<void> {
  const groups = await Group.find({
    'members.user': req.userId,
    'members.status': 'active',
  })
    .populate('admin', 'fullName profileImage')
    .lean()

  const currentPeriod = getCurrentPeriod()

  const enriched = await Promise.all(
    groups.map(async (g) => {
      const activeMembers = g.members.filter((m) => m.status === 'active')
      const contributions = await Contribution.find({
        group: g._id,
        period: currentPeriod,
      }).select('member status')

      return {
        ...g,
        memberCount: activeMembers.length,
        currentPeriodPaid: contributions.filter((c) => c.status === 'confirmed').length,
        currentPeriodTotal: activeMembers.length,
      }
    })
  )

  success(res, enriched)
}

export async function getGroupById(req: Request, res: Response): Promise<void> {
  const group = await Group.findOne({
    _id: req.params.id,
    'members.user': req.userId,
  }).populate('members.user', 'fullName profileImage phone')

  if (!group) {
    error(res, 'Group not found', 404)
    return
  }

  const currentPeriod = getCurrentPeriod()
  const contributions = await Contribution.find({
    group: group._id,
    period: currentPeriod,
  }).populate('member', 'fullName')

  const membersWithStatus = group.members
    .filter((m) => m.status === 'active')
    .map((m) => {
      const memberUser = m.user as unknown as { _id: { toString: () => string } }
      const contribution = contributions.find(
        (c) => c.member.toString() === memberUser._id.toString()
      )
      return {
        user: m.user,
        position: m.position,
        status: m.status,
        joinedAt: m.joinedAt,
        currentPeriodStatus: contribution?.status || 'pending',
        currentPeriodAmount: contribution?.amount,
      }
    })

  success(res, { ...group.toObject(), membersWithStatus })
}

export async function joinGroup(req: Request, res: Response): Promise<void> {
  const { inviteCode } = req.body
  if (!inviteCode) {
    error(res, 'Invite code required', 400)
    return
  }

  const group = await Group.findOne({ inviteCode, status: 'active' })
  if (!group) {
    error(res, 'Invalid invite code or group is not active', 404)
    return
  }

  const isMember = group.members.some(
    (m) => m.user.toString() === req.userId && m.status !== 'left'
  )
  if (isMember) {
    error(res, 'You are already a member of this group', 409)
    return
  }

  const activeMembers = group.members.filter((m) => m.status === 'active').length
  if (activeMembers >= group.maxMembers) {
    error(res, 'Group is full', 400)
    return
  }

  const nextPosition = group.members.length + 1
  group.members.push({
    user: req.userId as unknown as import('mongoose').Types.ObjectId,
    position: nextPosition,
    status: 'active',
    joinedAt: new Date(),
  })
  await group.save()

  const user = await User.findById(req.userId).select('fullName phone')
  if (user?.phone) {
    await arkesel
      .sendWelcomeToGroup(
        user.phone,
        user.fullName,
        group.name,
        group.contribution.amount,
        group.contribution.frequency
      )
      .catch(console.error)
  }

  req.app.get('io')?.to(`group:${group._id}`).emit('member:joined', {
    userId: req.userId,
    userName: user?.fullName,
    groupId: group._id,
  })

  success(res, group, 'Joined group successfully')
}

export async function getInviteLink(req: Request, res: Response): Promise<void> {
  const group = await Group.findOne({
    _id: req.params.id,
    'members.user': req.userId,
  }).select('inviteCode')

  if (!group) {
    error(res, 'Group not found', 404)
    return
  }

  const webUrl = process.env.WEB_URL || 'https://nkosuo.app'
  success(res, {
    inviteCode: group.inviteCode,
    inviteUrl: `${webUrl}/join/${group.inviteCode}`,
  })
}

export async function setPayoutOrder(req: Request, res: Response): Promise<void> {
  const group = await Group.findOne({ _id: req.params.id, admin: req.userId })
  if (!group) {
    error(res, 'Group not found or you are not the admin', 403)
    return
  }

  const { order } = req.body
  if (!Array.isArray(order) || order.length === 0) {
    error(res, 'Order must be a non-empty array of user IDs', 400)
    return
  }

  const activeMembers = group.members.filter((m) => m.status === 'active')
  const activeMemberIds = activeMembers.map((m) => m.user.toString())

  for (const userId of order) {
    if (!activeMemberIds.includes(userId)) {
      error(res, `User ${userId} is not an active member`, 400)
      return
    }
  }

  order.forEach((userId: string, idx: number) => {
    const member = group.members.find((m) => m.user.toString() === userId)
    if (member) member.position = idx + 1
  })

  await group.save()
  success(res, group.members.filter((m) => m.status === 'active'), 'Payout order updated')
}

function getCurrentPeriod(): string {
  const now = new Date()
  const year = now.getFullYear()
  const week = getWeekNumber(now)
  const month = String(now.getMonth() + 1).padStart(2, '0')
  // Default to monthly period
  return `${year}-${month}`
}

function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}
