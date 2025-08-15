import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';

export async function connectDB(uri) {
  await mongoose.connect(uri, { autoIndex: true });
}

export async function seedUsers() {
  const count = await User.countDocuments();
  if (count) return;
  const [adminPass, profPass, studentPass] = await Promise.all([
    bcrypt.hash('Admin123!', 10),
    bcrypt.hash('Prof123!', 10),
    bcrypt.hash('Student123!', 10)
  ]);
  await User.insertMany([
    { email: 'admin@example.com', name: 'Admin', role: 'admin', password: adminPass },
    { email: 'prof@example.com', name: 'Professor', role: 'professor', password: profPass },
    { email: 'student@example.com', name: 'Student', role: 'student', password: studentPass }
  ]);
}