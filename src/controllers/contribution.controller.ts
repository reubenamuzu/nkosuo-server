import { Request, Response } from 'express'
import { z } from 'zod'
import { Contribution } from '../models/Contribution.model'
import { Group } from '../models/Group.model'
import { User } from '../models/User.model'
import { generateOrderId } from '../utils/generateId'
import { success, error } from '../utils/response'
import * as arkesel from '../services/arkesel.service'
import * as paystack from '../services/paystack.service'

const cashContributionSchema = z.object({
  groupId: z.string(),
  memberId: z.string(),
  amount: z.number().positive(),
  period: z.string(),
})

const paystackContributionSchema = z.object({
  groupId: z.string(),
  amount: z.number().positive(),
})

export async function recordCashContribution(req: Request, res: Response): Promise<void> {
  const parsed = cashContributionSchema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }
  const { groupId, memberId, amount, period } = parsed.data

  const group = await Group.findOne({ _id: groupId, admin: req.userId })
  if (!group) {
    error(res, 'Group not found or you are not the admin', 403)
    return
  }

  const isMember = group.members.some(
    (m) => m.user.toString() === memberId && m.status === 'active'
  )
  if (!isMember) {
    error(res, 'User is not an active member of this group', 400)
    return
  }

  const contribution = await Contribution.create({
    group: groupId,
    member: memberId,
    amount,
    paymentMethod: 'cash',
    status: 'confirmed',
    recordedBy: req.userId,
    period,
  })

  if (group.model === 'goal' && group.goal) {
    await Group.updateOne({ _id: groupId }, { $inc: { 'goal.currentAmount': amount } })
  }

  const member = await User.findById(memberId).select('fullName phone')
  if (member?.phone) {
    await arkesel
      .sendContributionConfirmed(member.phone, member.fullName, group.name, amount)
      .catch(console.error)
  }

  req.app.get('io')?.to(`group:${groupId}`).emit('contribution:new', {
    memberName: member?.fullName,
    amount,
    period,
    groupId,
  })

  success(res, contribution, 'Cash contribution recorded', 201)
}

export async function initPaystackContribution(req: Request, res: Response): Promise<void> {
  const parsed = paystackContributionSchema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }
  const { groupId, amount } = parsed.data

  const group = await Group.findOne({
    _id: groupId,
    'members.user': req.userId,
    'members.status': 'active',
  })
  if (!group) {
    error(res, 'Group not found or you are not an active member', 403)
    return
  }

  const user = await User.findById(req.userId).select('email')
  if (!user) {
    error(res, 'User not found', 404)
    return
  }

  const reference = generateOrderId()
  const period = getCurrentPeriod()

  const { authorizationUrl } = await paystack.initializeTransaction({
    email: user.email,
    amount: amount * 100, // convert to pesewas
    reference,
    metadata: { groupId, userId: req.userId, period },
    callbackUrl: `${process.env.WEB_URL}/payment/callback`,
  })

  await Contribution.create({
    group: groupId,
    member: req.userId,
    amount,
    paymentMethod: 'paystack',
    paystackReference: reference,
    status: 'pending',
    period,
  })

  success(res, { authorizationUrl, reference }, 'Payment initialized')
}

export async function confirmCashContribution(req: Request, res: Response): Promise<void> {
  const contribution = await Contribution.findById(req.params.id).populate('group')
  if (!contribution) {
    error(res, 'Contribution not found', 404)
    return
  }

  const group = contribution.group as unknown as { admin: { toString: () => string }; name: string; _id: unknown }
  if (group.admin.toString() !== req.userId) {
    error(res, 'Only the group admin can confirm contributions', 403)
    return
  }

  if (contribution.status === 'confirmed') {
    error(res, 'Contribution already confirmed', 400)
    return
  }

  contribution.status = 'confirmed'
  await contribution.save()

  const member = await User.findById(contribution.member).select('fullName phone')
  if (member?.phone) {
    await arkesel
      .sendContributionConfirmed(member.phone, member.fullName, group.name, contribution.amount)
      .catch(console.error)
  }

  req.app.get('io')?.to(`group:${group._id}`).emit('contribution:confirmed', {
    contributionId: contribution._id,
    memberName: member?.fullName,
    amount: contribution.amount,
    period: contribution.period,
  })

  success(res, contribution, 'Contribution confirmed')
}

function getCurrentPeriod(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}
