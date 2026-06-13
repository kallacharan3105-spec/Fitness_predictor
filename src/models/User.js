import mongoose from 'mongoose';

const WeightHistorySchema = new mongoose.Schema({
  date: {
    type: Date,
    default: Date.now,
  },
  weight: {
    type: Number,
    required: true,
  },
});

const UserSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Please provide a username'],
    unique: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
  },
  hasCompletedProfile: {
    type: Boolean,
    default: false,
  },
  profile: {
    gender: { type: String, enum: ['male', 'female', 'other'] },
    age: { type: Number },
    height: { type: Number },
    weight: { type: Number },
    workoutsPerWeek: { type: Number },
    dietType: { type: String, enum: ['veg', 'nonveg'] },
    consumeDairy: { type: Boolean },
    goal: { type: String, enum: ['cut', 'bulk', 'recomp'] },
    targetWeight: { type: Number },
  },
  plan: {
    caloriesTarget: { type: Number },
    proteinTarget: { type: Number },
    workoutSplitName: { type: String }, // e.g. "Push-Pull-Legs", "Upper-Lower", "Full Body"
    workoutSplitDetails: [String],
    meals: [String],
    timelineWeeks: { type: Number }, // Estimated weeks to reach target weight
    timelineStatus: { type: String }, // "gain", "loss", "maintain"
  },
  weightHistory: [WeightHistorySchema],
}, { timestamps: true });

export default mongoose.models.User || mongoose.model('User', UserSchema);
