import mongoose, { Document, Schema, Types } from 'mongoose'
import { generateInviteCode } from '../utils/generateId'

export interface IGroupMember {
  user: Types.ObjectId
  position?: number
  status: 'active' | 'suspended' | 'left'
  joinedAt: Date
}

// Omit 'model' to avoid conflict with Mongoose Document.model() method
export interface IGroup extends Omit<Document, 'model'> {
  _id: Types.ObjectId
  name: string
  description?: string
  model: 'rotating' | 'goal' | 'investment' | 'individual'
  admin: Types.ObjectId
  members: IGroupMember[]
  contribution: {
    amount: number
    frequency: 'daily' | 'weekly' | 'monthly' | 'flexible'
    nextDueDate?: Date
  }
  goal?: {
    targetAmount: number
    deadline?: Date
    currentAmount: number
  }
  maxMembers: number
  inviteCode: string
  status: 'active' | 'completed' | 'paused' | 'closed'
  createdAt: Date
}

const GroupSchema = new Schema<IGroup>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    model: {
      type: String,
      enum: ['rotating', 'goal', 'investment', 'individual'],
      required: true,
    },
    admin: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    members: [
      {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        position: { type: Number },
        status: {
          type: String,
          enum: ['active', 'suspended', 'left'],
          default: 'active',
        },
        joinedAt: { type: Date, default: Date.now },
      },
    ],
    contribution: {
      amount: { type: Number, required: true },
      frequency: {
        type: String,
        enum: ['daily', 'weekly', 'monthly', 'flexible'],
        required: true,
      },
      nextDueDate: { type: Date },
    },
    goal: {
      targetAmount: { type: Number },
      deadline: { type: Date },
      currentAmount: { type: Number, default: 0 },
    },
    maxMembers: { type: Number, default: 20 },
    inviteCode: { type: String, unique: true },
    status: {
      type: String,
      enum: ['active', 'completed', 'paused', 'closed'],
      default: 'active',
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
;(GroupSchema as any).pre('save', function (this: IGroup, next: () => void) {
  if (!this.inviteCode) {
    this.inviteCode = generateInviteCode()
  }
  next()
})

export const Group = mongoose.model<IGroup>('Group', GroupSchema)
