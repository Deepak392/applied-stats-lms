import mongoose from 'mongoose';

const AttendanceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: String,
  date: String, // store yyyy-mm-dd for simplicity
  status: { type: String, enum: ['Present', 'Absent'], required: true }
}, { timestamps: true });

export default mongoose.model('Attendance', AttendanceSchema);