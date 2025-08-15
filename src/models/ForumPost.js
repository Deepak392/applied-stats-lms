import mongoose from 'mongoose';

const ForumPostSchema = new mongoose.Schema({
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  authorName: String,
  question: { type: String, required: true },
  resolved: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.model('ForumPost', ForumPostSchema);