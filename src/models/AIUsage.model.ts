import mongoose, { Document, Schema, Types } from 'mongoose'

export type AIFeature =
  | 'chat'
  | 'report'
  | 'insight'
  | 'prediction'
  | 'groupSetup'
  | 'anomaly'
  | 'payoutOrder'

export interface IAIUsage extends Document {
  _id: Types.ObjectId
  user: Types.ObjectId
  feature: AIFeature
  tokensUsed: number
  date: Date
  createdAt: Date
}

const AIUsageSchema = new Schema<IAIUsage>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    feature: {
      type: String,
      enum: ['chat', 'report', 'insight', 'prediction', 'groupSetup', 'anomaly', 'payoutOrder'],
      required: true,
    },
    tokensUsed: { type: Number, required: true },
    date: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

AIUsageSchema.index({ user: 1, feature: 1, date: 1 })

export const AIUsage = mongoose.model<IAIUsage>('AIUsage', AIUsageSchema)
