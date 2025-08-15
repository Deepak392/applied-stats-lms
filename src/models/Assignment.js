import mongoose from 'mongoose';

const AssignmentSchema = new mongoose.Schema({
  title: String,
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  studentName: String,
  fileId: mongoose.Schema.Types.ObjectId, // GridFS file id
  grade: String,
  feedback: String
}, { timestamps: true });

export default mongoose.model('Assignment', AssignmentSchema);