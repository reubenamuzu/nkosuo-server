import cron from 'node-cron'
import { Server } from 'socket.io'
import { Group } from '../models/Group.model'
import { Contribution } from '../models/Contribution.model'
import { User } from '../models/User.model'
import * as arkesel from './arkesel.service'
import * as notification from './notification.service'
import { aiAnomalyDetection } from './claude.service'

function getCurrentPeriod(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

async function sendUpcomingReminders(_io: Server): Promise<void> {
  try {
    const threeDaysFromNow = addDays(new Date(), 3)
    const dayAfter = addDays(new Date(), 4)

    const groups = await Group.find({
      status: 'active',
      'contribution.nextDueDate': { $gte: threeDaysFromNow, $lt: dayAfter },
    }).populate('members.user', 'fullName phone pushToken')

    for (const group of groups) {
      for (const member of group.members.filter((m) => m.status === 'active')) {
        const user = member.user as unknown as { fullName: string; phone: string; _id: { toString: () => string } }
        if (user?.phone) {
          const dueDate = group.contribution.nextDueDate?.toLocaleDateString('en-GH') || 'soon'
          await arkesel
            .sendContributionReminder(
              user.phone,
              user.fullName,
              group.name,
              group.contribution.amount,
              dueDate
            )
            .catch(console.error)
        }
      }
    }
  } catch (err) {
    console.error('Upcoming reminders cron error:', err)
  }
}

async function sendTodayReminders(_io: Server): Promise<void> {
  try {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = addDays(today, 1)

    const groups = await Group.find({
      status: 'active',
      'contribution.nextDueDate': { $gte: today, $lt: tomorrow },
    }).populate('members.user', 'fullName phone')

    const currentPeriod = getCurrentPeriod()

    for (const group of groups) {
      for (const member of group.members.filter((m) => m.status === 'active')) {
        const user = member.user as unknown as { fullName: string; phone: string; _id: { toString: () => string } }

        const paid = await Contribution.findOne({
          group: group._id,
          member: user._id,
          period: currentPeriod,
          status: 'confirmed',
        })

        if (!paid && user?.phone) {
          const dueDate = 'today'
          await arkesel
            .sendContributionReminder(
              user.phone,
              user.fullName,
              group.name,
              group.contribution.amount,
              dueDate
            )
            .catch(console.error)
        }
      }
    }
  } catch (err) {
    console.error('Today reminders cron error:', err)
  }
}

async function markOverdueContributions(_io: Server): Promise<void> {
  try {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    yesterday.setHours(23, 59, 59, 999)

    const groups = await Group.find({
      status: 'active',
      'contribution.nextDueDate': { $lt: yesterday },
    }).populate('members.user', 'fullName phone')

    const currentPeriod = getCurrentPeriod()

    for (const group of groups) {
      for (const member of group.members.filter((m) => m.status === 'active')) {
        const user = member.user as unknown as { fullName: string; phone: string; _id: string }

        const existing = await Contribution.findOne({
          group: group._id,
          member: user._id.toString(),
          period: currentPeriod,
        })

        if (!existing) {
          const dueDate = group.contribution.nextDueDate || yesterday
          const daysLate = Math.floor((Date.now() - dueDate.getTime()) / (1000 * 60 * 60 * 24))

          await Contribution.create({
            group: group._id,
            member: user._id.toString(),
            amount: group.contribution.amount,
            paymentMethod: 'cash',
            status: 'pending',
            period: currentPeriod,
            wasLate: true,
            daysLate: Math.max(daysLate, 1),
          })

          if (user?.phone) {
            await arkesel
              .sendOverdueWarning(user.phone, user.fullName, group.name, Math.max(daysLate, 1))
              .catch(console.error)
          }
        } else if (existing.status === 'pending' && group.contribution.nextDueDate) {
          const daysLate = Math.floor(
            (Date.now() - group.contribution.nextDueDate.getTime()) / (1000 * 60 * 60 * 24)
          )
          if (daysLate > 0) {
            existing.wasLate = true
            existing.daysLate = daysLate
            await existing.save()

            if (user?.phone) {
              await arkesel
                .sendOverdueWarning(user.phone, user.fullName, group.name, daysLate)
                .catch(console.error)
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('Mark overdue cron error:', err)
  }
}

async function runDailyFraudChecks(_io: Server): Promise<void> {
  try {
    const groups = await Group.find({ status: 'active' }).select('_id admin')

    for (const group of groups) {
      try {
        const result = await aiAnomalyDetection(
          group.admin.toString(),
          group._id.toString()
        )

        if (result.overallRisk === 'high') {
          await notification.notifyUser(
            group.admin.toString(),
            'ai',
            'High Risk Alert',
            `SusuAI detected high-risk anomalies in your group. Review immediately.`
          )
        }
      } catch {
        // Skip individual group failures
      }
    }
  } catch (err) {
    console.error('Fraud check cron error:', err)
  }
}

async function generateWeeklyInsights(): Promise<void> {
  try {
    const groups = await Group.find({ status: 'active' }).select('_id admin')

    for (const group of groups) {
      try {
        await notification.notifyUser(
          group.admin.toString(),
          'ai',
          'Weekly Insight Ready',
          `Your weekly SusuAI group insight is ready. Open Nkosuo to view.`
        )
      } catch {
        // Skip individual failures
      }
    }
  } catch (err) {
    console.error('Weekly insights cron error:', err)
  }
}

export function initCronJobs(io: Server): void {
  // 8am daily: contribution reminders (3 days before due)
  cron.schedule('0 8 * * *', () => sendUpcomingReminders(io))

  // 9am daily: same-day reminders
  cron.schedule('0 9 * * *', () => sendTodayReminders(io))

  // 7am daily: mark overdue contributions
  cron.schedule('0 7 * * *', () => markOverdueContributions(io))

  // 10am daily: fraud detection on active groups
  cron.schedule('0 10 * * *', () => runDailyFraudChecks(io))

  // Monday 8am: weekly AI insights
  cron.schedule('0 8 * * 1', () => generateWeeklyInsights())

  console.log('Cron jobs initialized')
}
