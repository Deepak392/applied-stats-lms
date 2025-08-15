import mongoose from 'mongoose';

const NoteSchema = new mongoose.Schema({
  title: String,
  week: String,
  fileId: mongoose.Schema.Types.ObjectId, // GridFS file id
  uploadedBy: String
}, { timestamps: true });

export default mongoose.model('Note', NoteSchema);