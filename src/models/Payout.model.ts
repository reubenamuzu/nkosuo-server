import mongoose, { Document, Schema, Types } from 'mongoose'

export interface IPayout extends Document {
  _id: Types.ObjectId
  group: Types.ObjectId
  recipient: Types.ObjectId
  amount: number
  status: 'pending' | 'approved' | 'processing' | 'completed' | 'failed'
  approvedBy?: Types.ObjectId
  paystackTransferCode?: string
  approvedAt?: Date
  completedAt?: Date
  createdAt: Date
}

const PayoutSchema = new Schema<IPayout>(
  {
    group: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'processing', 'completed', 'failed'],
      default: 'pending',
    },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    paystackTransferCode: { type: String },
    approvedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

export const Payout = mongoose.model<IPayout>('Payout', PayoutSchema)
