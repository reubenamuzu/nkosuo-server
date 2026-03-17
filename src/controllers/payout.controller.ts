import { Request, Response } from 'express'
import { z } from 'zod'
import { Payout } from '../models/Payout.model'
import { Group } from '../models/Group.model'
import { User } from '../models/User.model'
import { Contribution } from '../models/Contribution.model'
import { generateOrderId } from '../utils/generateId'
import { success, error } from '../utils/response'
import * as paystack from '../services/paystack.service'
import * as notification from '../services/notification.service'

const requestPayoutSchema = z.object({
  groupId: z.string(),
})

const approvePayoutSchema = z.object({
  momoNumber: z.string(),
  momoNetwork: z.enum(['MTN', 'Telecel', 'AirtelTigo']),
  recipientName: z.string(),
})

export async function requestPayout(req: Request, res: Response): Promise<void> {
  const parsed = requestPayoutSchema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }
  const { groupId } = parsed.data

  const group = await Group.findOne({
    _id: groupId,
    'members.user': req.userId,
    'members.status': 'active',
    model: 'rotating',
    status: 'active',
  })
  if (!group) {
    error(res, 'Group not found or not eligible for payout', 404)
    return
  }

  const member = group.members.find((m) => m.user.toString() === req.userId)
  if (!member) {
    error(res, 'You are not an active member', 403)
    return
  }

  // Check if there's an existing pending payout for this member in this group
  const existingPayout = await Payout.findOne({
    group: groupId,
    recipient: req.userId,
    status: { $in: ['pending', 'approved', 'processing'] },
  })
  if (existingPayout) {
    error(res, 'You already have a pending payout request', 409)
    return
  }

  const totalMembers = group.members.filter((m) => m.status === 'active').length
  const amount = group.contribution.amount * totalMembers

  const payout = await Payout.create({
    group: groupId,
    recipient: req.userId,
    amount,
    status: 'pending',
  })

  await notification.notifyUser(
    group.admin.toString(),
    'payout',
    'Payout Request',
    `A member has requested a payout of GH¢${amount} from ${group.name}`
  )

  success(res, payout, 'Payout request submitted', 201)
}

export async function approvePayout(req: Request, res: Response): Promise<void> {
  const parsed = approvePayoutSchema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }
  const { momoNumber, momoNetwork, recipientName } = parsed.data

  const payout = await Payout.findById(req.params.id).populate('group')
  if (!payout) {
    error(res, 'Payout not found', 404)
    return
  }

  const group = payout.group as unknown as { admin: { toString: () => string }; name: string }
  if (group.admin.toString() !== req.userId) {
    error(res, 'Only the group admin can approve payouts', 403)
    return
  }

  if (payout.status !== 'pending') {
    error(res, 'Payout is not in pending state', 400)
    return
  }

  const bankCode = paystack.MOMO_BANK_CODES[momoNetwork]
  const recipientCode = await paystack.createTransferRecipient({
    type: 'mobile_money',
    name: recipientName,
    accountNumber: momoNumber,
    bankCode,
  })

  const reference = generateOrderId()
  const transferCode = await paystack.initiateTransfer({
    amount: payout.amount * 100, // convert to pesewas
    recipient: recipientCode,
    reason: `Nkosuo payout from ${group.name}`,
    reference,
  })

  payout.status = 'processing'
  payout.approvedBy = req.userId as unknown as import('mongoose').Types.ObjectId
  payout.paystackTransferCode = transferCode
  payout.approvedAt = new Date()
  await payout.save()

  success(res, payout, 'Payout approved and transfer initiated')
}

export async function getGroupPayouts(req: Request, res: Response): Promise<void> {
  const group = await Group.findOne({
    _id: req.params.groupId,
    'members.user': req.userId,
  })
  if (!group) {
    error(res, 'Group not found', 404)
    return
  }

  const payouts = await Payout.find({ group: req.params.groupId })
    .populate('recipient', 'fullName profileImage')
    .populate('approvedBy', 'fullName')
    .sort({ createdAt: -1 })

  success(res, payouts)
}
