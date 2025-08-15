import 'dotenv/config';
import path from 'path';
import express from 'express';
import session from 'express-session';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import csrf from 'csurf';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import MongoStore from 'connect-mongo';
import { fileURLToPath } from 'url';

import { connectDB, seedUsers } from './src/db.js';
import { ensureAuth } from './src/middleware/auth.js';
import { requireRole } from './src/middleware/rbac.js';
import { makeStorage, openBucket } from './src/storage/gridfs.js';
import { toLocal } from './src/utils/validators.js';
import User from './src/models/User.js';
import Note from './src/models/Note.js';
import Announcement from './src/models/Announcement.js';
import Assignment from './src/models/Assignment.js';
import ForumPost from './src/models/ForumPost.js';
import Attendance from './src/models/Attendance.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1); // for rate‑limit & secure cookies behind proxies/containers
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use('/public', express.static(path.join(__dirname, 'public'), { maxAge: '7d' }));

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'img-src': ["'self'", 'data:', 'https:'],
      'script-src': ["'self'", 'https://cdn.jsdelivr.net', "'unsafe-inline'"],
      'style-src': ["'self'", 'https://cdn.jsdelivr.net', "'unsafe-inline'"],
      'font-src': ["'self'", 'https://cdn.jsdelivr.net', 'data:']
    }
  }
}));
app.use(compression());
app.use(morgan('dev'));
app.use(cookieParser());
app.use(bodyParser.urlencoded({ extended: true }));

// ── Global Rate Limit (sliding window)
const windowMs = Number(process.env.RATE_WINDOW_MS || 60000);
const maxReq = Number(process.env.RATE_MAX || 300);
const limiter = rateLimit({ windowMs, max: maxReq, standardHeaders: true, legacyHeaders: false });
app.use(limiter);

// ── DB
const MONGODB_URI = process.env.MONGODB_URI;
await connectDB(MONGODB_URI);
await seedUsers();

// ── Sessions (Mongo store)
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev_secret_change_me',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: MONGODB_URI, ttl: 60 * 60 * 8 }),
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 8
  }
}));

// ── CSRF
const csrfProtection = csrf();
app.use(csrfProtection);

// ── Locals
app.use((req, res, next) => {
  res.locals.csrfToken = req.csrfToken();
  res.locals.user = req.session.user || null;
  res.locals.toLocal = toLocal;
  next();
});

// ── Upload middleware (GridFS)
const upload = makeStorage(MONGODB_URI);

// ─────────────────────────────────────────────────────────────
// Auth Routes (with login‑specific rate limit)
// ─────────────────────────────────────────────────────────────
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.LOGIN_RATE_MAX || 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many login attempts. Please try again later.'
});

app.get('/', (req, res) => res.redirect('/login'));

app.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  res.render('login', { title: 'Login' });
});

app.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(401).render('login', { title: 'Login', error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(401).render('login', { title: 'Login', error: 'Invalid credentials' });
  req.session.user = { id: user._id, email: user.email, name: user.name, role: user.role };
  res.redirect('/dashboard');
});

app.post('/logout', ensureAuth, (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

// ─────────────────────────────────────────────────────────────
// Dashboard
// ─────────────────────────────────────────────────────────────
app.get('/dashboard', ensureAuth, (req, res) => {
  res.render('dashboard', { title: 'Dashboard' });
});

// ─────────────────────────────────────────────────────────────
// Notes
// ─────────────────────────────────────────────────────────────
app.get('/notes', ensureAuth, async (req, res) => {
  const notes = await Note.find().sort({ createdAt: -1 }).lean();
  res.render('notes', { title: 'Notes', notes });
});

app.post('/notes', ensureAuth, requireRole(['admin', 'professor']), upload.single('noteFile'), async (req, res) => {
  if (!req.file?.id) return res.status(400).send('Upload failed');
  await Note.create({
    title: req.body.title || req.file.metadata?.original || 'Note',
    week: req.body.week || '',
    fileId: req.file.id,
    uploadedBy: req.session.user.name
  });
  res.redirect('/notes');
});

// Stream / download a file by GridFS id
app.get('/files/:bucket/:id', ensureAuth, async (req, res) => {
  const { bucket, id } = req.params;
  const gfs = openBucket(bucket);
  try {
    const _id = new (await import('mongoose')).default.Types.ObjectId(id);
    const files = await gfs.find({ _id }).toArray();
    if (!files?.length) return res.status(404).send('File not found');
    res.set('Content-Type', files[0].contentType || 'application/octet-stream');
    res.set('Content-Disposition', `attachment; filename="${files[0].filename}"`);
    gfs.openDownloadStream(_id).pipe(res);
  } catch (e) {
    res.status(400).send('Invalid file id');
  }
});

// ─────────────────────────────────────────────────────────────
// Announcements
// ─────────────────────────────────────────────────────────────
app.get('/announcements', ensureAuth, async (req, res) => {
  const announcements = await Announcement.find().sort({ createdAt: -1 }).lean();
  res.render('announcements', { title: 'Announcements', announcements });
});

app.post('/announcements', ensureAuth, requireRole(['admin', 'professor']), async (req, res) => {
  const { message } = req.body;
  if (!message?.trim()) return res.status(400).send('Message required');
  await Announcement.create({ message: message.trim(), author: req.session.user.name });
  res.redirect('/announcements');
});

// ─────────────────────────────────────────────────────────────
// Assignments
// ─────────────────────────────────────────────────────────────
app.get('/assignments', ensureAuth, async (req, res) => {
  const isStaff = ['admin', 'professor'].includes(req.session.user.role);
  const assignments = await Assignment.find().sort({ createdAt: -1 }).lean();
  res.render('assignments', { title: 'Assignments', assignments, isStaff });
});

app.post('/assignments/upload', ensureAuth, upload.single('assignmentFile'), async (req, res) => {
  if (!req.file?.id) return res.status(400).send('Upload failed');
  await Assignment.create({
    title: req.body.title || req.file.metadata?.original || 'Submission',
    studentId: req.session.user.id,
    studentName: req.session.user.name,
    fileId: req.file.id
  });
  res.redirect('/assignments');
});

app.post('/assignments/grade', ensureAuth, requireRole(['admin', 'professor']), async (req, res) => {
  const { id, grade, feedback } = req.body;
  await Assignment.findByIdAndUpdate(id, { $set: { grade, feedback } });
  res.redirect('/assignments');
});

// ─────────────────────────────────────────────────────────────
// Forum
// ─────────────────────────────────────────────────────────────
app.get('/forum', ensureAuth, async (req, res) => {
  const posts = await ForumPost.find().sort({ createdAt: -1 }).lean();
  res.render('forum', { title: 'Forum', posts });
});

app.post('/forum', ensureAuth, async (req, res) => {
  const { question } = req.body;
  if (!question?.trim()) return res.status(400).send('Question required');
  await ForumPost.create({ authorId: req.session.user.id, authorName: req.session.user.name, question: question.trim() });
  res.redirect('/forum');
});

app.post('/forum/resolve', ensureAuth, requireRole(['admin', 'professor']), async (req, res) => {
  const { id } = req.body;
  await ForumPost.findByIdAndUpdate(id, { $set: { resolved: true } });
  res.redirect('/forum');
});

// ─────────────────────────────────────────────────────────────
// Attendance
// ─────────────────────────────────────────────────────────────
app.get('/attendance', ensureAuth, async (req, res) => {
  const isStaff = ['admin', 'professor'].includes(req.session.user.role);
  const my = await Attendance.find({ userId: req.session.user.id }).sort({ date: -1 }).lean();
  const all = isStaff ? await Attendance.find().sort({ date: -1 }).lean() : [];
  res.render('attendance', { title: 'Attendance', records: my, isStaff, courseRecords: all });
});

app.post('/attendance', ensureAuth, requireRole(['admin', 'professor']), async (req, res) => {
  const { userEmail, date, status } = req.body;
  const user = await User.findOne({ email: userEmail });
  if (!user) return res.status(400).send('Unknown user');
  await Attendance.create({ userId: user._id, name: user.name, date, status });
  res.redirect('/attendance');
});

// 404
app.use((req, res) => res.status(404).render('dashboard', { title: 'Not Found' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`LMS running → http://localhost:${PORT}`));