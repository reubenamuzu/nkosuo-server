import mongoose, { Document, Schema, Types } from 'mongoose'

export interface INotification extends Document {
  _id: Types.ObjectId
  user: Types.ObjectId
  type: 'reminder' | 'confirmation' | 'payout' | 'system' | 'ai'
  title: string
  body: string
  isRead: boolean
  createdAt: Date
}

const NotificationSchema = new Schema<INotification>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['reminder', 'confirmation', 'payout', 'system', 'ai'],
      required: true,
    },
    title: { type: String, required: true },
    body: { type: String, required: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

NotificationSchema.index({ user: 1, isRead: 1, createdAt: -1 })

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema)
