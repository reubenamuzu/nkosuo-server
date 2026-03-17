import mongoose, { Document, Schema, Types } from 'mongoose'

export interface IMessage extends Document {
  _id: Types.ObjectId
  group: Types.ObjectId
  sender: Types.ObjectId
  text: string
  createdAt: Date
}

const MessageSchema = new Schema<IMessage>(
  {
    group: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

MessageSchema.index({ group: 1, createdAt: -1 })

export const Message = mongoose.model<IMessage>('Message', MessageSchema)
