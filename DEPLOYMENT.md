# 🚀 Free Deployment Guide

## Option 1: Render.com (Recommended)

### Step 1: Create Render Account
1. Go to [render.com](https://render.com)
2. Sign up with GitHub (free)

### Step 2: Deploy Web Service
1. Click "New +" → "Web Service"
2. Connect your GitHub repository
3. Select this repository
4. Configure:
   - **Name**: `applied-stats-lms`
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`

### Step 3: Set Environment Variables
Add these in Render dashboard:
- `NODE_ENV`: `production`
- `SESSION_SECRET`: `your-super-secret-key-here`
- `MONGODB_URI`: `your-mongodb-atlas-connection-string`

### Step 4: Get Free MongoDB Atlas Database
1. Go to [MongoDB Atlas](https://www.mongodb.com/atlas/database)
2. Create FREE account
3. Create FREE cluster (M0)
4. Get connection string
5. Add to Render environment variables

## Option 2: Railway.app

### Step 1: Create Railway Account
1. Go to [railway.app](https://railway.app)
2. Sign up with GitHub

### Step 2: Deploy
1. Click "New Project"
2. Select "Deploy from GitHub repo"
3. Select this repository
4. Railway will auto-detect Node.js

### Step 3: Add MongoDB
1. Click "New" → "Database" → "MongoDB"
2. Railway will provide connection string
3. Add to environment variables

## Option 3: Heroku

### Step 1: Create Heroku Account
1. Go to [heroku.com](https://heroku.com)
2. Sign up (free tier available)

### Step 2: Deploy
```bash
heroku create your-app-name
git push heroku main
```

### Step 3: Add MongoDB
```bash
heroku addons:create mongolab:sandbox
```

## Demo Credentials
- **Admin**: `admin@example.com` / `Admin123!`
- **Professor**: `prof@example.com` / `Prof123!`
- **Student**: `student@example.com` / `Student123!`

## Features
- ✅ File upload/download
- ✅ Assignment submission & grading
- ✅ Discussion forum
- ✅ Announcements
- ✅ Attendance tracking
- ✅ Role-based access control
