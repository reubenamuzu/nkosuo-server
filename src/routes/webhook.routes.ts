import { Router, Request, Response } from 'express'
import { verifyWebhookSignature } from '../services/paystack.service'
import { Contribution } from '../models/Contribution.model'
import { Payout } from '../models/Payout.model'
import { User } from '../models/User.model'
import { Group } from '../models/Group.model'
import * as arkesel from '../services/arkesel.service'
import * as notification from '../services/notification.service'

const router = Router()

router.post('/paystack', async (req: Request, res: Response): Promise<void> => {
  const signature = req.headers['x-paystack-signature'] as string

  if (!verifyWebhookSignature(req.body as Buffer, signature)) {
    res.status(401).json({ message: 'Invalid signature' })
    return
  }

  const payload = JSON.parse((req.body as Buffer).toString())
  const { event, data } = payload

  const io = req.app.get('io')

  try {
    if (event === 'charge.success') {
      const reference = data.reference
      const contribution = await Contribution.findOne({ paystackReference: reference })
      if (contribution && contribution.status === 'pending') {
        contribution.status = 'confirmed'
        await contribution.save()

        const group = await Group.findById(contribution.group)
        const member = await User.findById(contribution.member).select('fullName phone')

        if (group && member?.phone) {
          await arkesel
            .sendContributionConfirmed(member.phone, member.fullName, group.name, contribution.amount)
            .catch(console.error)

          if (group.model === 'goal' && group.goal) {
            await Group.updateOne(
              { _id: group._id },
              { $inc: { 'goal.currentAmount': contribution.amount } }
            )
          }

          io?.to(`group:${group._id}`).emit('contribution:new', {
            memberName: member.fullName,
            amount: contribution.amount,
            period: contribution.period,
            groupId: group._id,
          })
        }
      }
    }

    if (event === 'transfer.success') {
      const transferCode = data.transfer_code
      const payout = await Payout.findOne({ paystackTransferCode: transferCode })
      if (payout) {
        payout.status = 'completed'
        payout.completedAt = new Date()
        await payout.save()

        const group = await Group.findById(payout.group).select('name')
        const recipient = await User.findById(payout.recipient).select('fullName phone')

        if (recipient?.phone && group) {
          await arkesel
            .sendPayoutReceived(recipient.phone, recipient.fullName, payout.amount, group.name)
            .catch(console.error)
        }

        io?.to(`user:${payout.recipient}`).emit('payout:completed', {
          payoutId: payout._id,
          amount: payout.amount,
          groupName: group?.name,
        })
      }
    }

    if (event === 'transfer.failed') {
      const transferCode = data.transfer_code
      const payout = await Payout.findOne({ paystackTransferCode: transferCode })
      if (payout) {
        payout.status = 'failed'
        await payout.save()

        const group = await Group.findById(payout.group).select('admin name')
        if (group) {
          await notification.notifyUser(
            group.admin.toString(),
            'payout',
            'Payout Failed',
            `A payout of GH¢${payout.amount} from ${group.name} failed. Please review and retry.`
          )
        }
      }
    }

    if (event === 'subscription.create') {
      const customerEmail = data.customer?.email
      const planCode = data.plan?.plan_code
      const subCode = data.subscription_code
      const nextPaymentDate = data.next_payment_date

      if (customerEmail) {
        const planMap: Record<string, 'starter' | 'pro' | 'business'> = {
          PLN_starter: 'starter',
          PLN_pro: 'pro',
          PLN_business: 'business',
        }
        const plan = planMap[planCode] || 'starter'

        await User.updateOne(
          { email: customerEmail },
          {
            'subscription.plan': plan,
            'subscription.paystackSubCode': subCode,
            'subscription.currentPeriodEnd': nextPaymentDate ? new Date(nextPaymentDate) : undefined,
          }
        )
      }
    }

    if (event === 'subscription.disable') {
      const customerEmail = data.customer?.email
      if (customerEmail) {
        await User.updateOne(
          { email: customerEmail },
          {
            'subscription.plan': 'free',
            'subscription.paystackSubCode': undefined,
            'subscription.currentPeriodEnd': undefined,
          }
        )
      }
    }
  } catch (err) {
    console.error('Webhook processing error:', err)
  }

  res.status(200).json({ received: true })
})

export default router
