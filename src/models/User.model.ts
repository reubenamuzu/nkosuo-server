import mongoose, { Document, Schema, Types } from 'mongoose'

export interface IUser extends Document {
  _id: Types.ObjectId
  fullName: string
  email: string
  phone: string
  passwordHash?: string
  googleId?: string
  profileImage?: string
  dateOfBirth?: Date
  isPhoneVerified: boolean
  isEmailVerified: boolean
  pushToken?: string
  subscription: {
    plan: 'free' | 'starter' | 'pro' | 'business'
    aiAddon: boolean
    paystackSubCode?: string
    currentPeriodEnd?: Date
  }
  createdAt: Date
}

const UserSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, select: false },
    googleId: { type: String, sparse: true },
    profileImage: { type: String },
    dateOfBirth: { type: Date },
    isPhoneVerified: { type: Boolean, default: false },
    isEmailVerified: { type: Boolean, default: false },
    pushToken: { type: String },
    subscription: {
      plan: {
        type: String,
        enum: ['free', 'starter', 'pro', 'business'],
        default: 'free',
      },
      aiAddon: { type: Boolean, default: false },
      paystackSubCode: { type: String },
      currentPeriodEnd: { type: Date },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

export const User = mongoose.model<IUser>('User', UserSchema)
