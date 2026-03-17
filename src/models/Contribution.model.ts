import mongoose, { Document, Schema, Types } from 'mongoose'

export interface IContribution extends Document {
  _id: Types.ObjectId
  group: Types.ObjectId
  member: Types.ObjectId
  amount: number
  paymentMethod: 'paystack' | 'cash'
  paystackReference?: string
  status: 'pending' | 'confirmed' | 'failed'
  recordedBy?: Types.ObjectId
  period: string
  wasLate: boolean
  daysLate: number
  createdAt: Date
}

const ContributionSchema = new Schema<IContribution>(
  {
    group: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    member: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['paystack', 'cash'], required: true },
    paystackReference: { type: String },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'failed'],
      default: 'pending',
    },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    period: { type: String, required: true },
    wasLate: { type: Boolean, default: false },
    daysLate: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

ContributionSchema.index({ paystackReference: 1 }, { sparse: true })
ContributionSchema.index({ group: 1, member: 1, period: 1 })

export const Contribution = mongoose.model<IContribution>('Contribution', ContributionSchema)
