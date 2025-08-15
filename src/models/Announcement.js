import mongoose from 'mongoose';

const AnnouncementSchema = new mongoose.Schema({
  message: { type: String, required: true },
  author: String
}, { timestamps: true });

export default mongoose.model('Announcement', AnnouncementSchema);