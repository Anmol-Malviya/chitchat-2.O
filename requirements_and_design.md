# React Native Chat Application: Requirements & Technical Design Document (MongoDB Stack)

This document provides the complete requirements, system design, and technical specifications for building a WhatsApp-like mobile chat application with offline capability, MongoDB database, custom Node.js backend, and SMTP notifications.

---

## 1. Functional Requirements

### User Authentication & Profile
- **Email/Password Auth**: Users register and log in with email and password.
- **Username Customization**: Users choose a unique username checked in real-time.
- **Profile Details**: Display name, username, and "About" status.

### Chat & Messaging
- **One-on-One Chats**: Direct messaging between two users using usernames.
- **Real-Time Delivery**: Messages are sent/received in real-time using Socket.io.
- **Offline Support**: Previous messages cached locally using SQLite for offline viewing.

---

## 2. Technical Stack & Architecture

- **Frontend**: Expo / React Native (TypeScript) with SQLite (`expo-sqlite`)
- **Backend**: Node.js + Express + Socket.io
- **Database**: MongoDB (Mongoose ODM)
- **SMTP**: Nodemailer

---

## 3. MongoDB Schemas (Mongoose)

### User Schema (`models/User.js`)
```javascript
const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true, minlength: 3 },
  email: { type: String, unique: true, required: true },
  password: { type: String, required: true },
  displayName: String,
  about: { type: String, default: 'Hey there! I am using this Chat App.' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);
```

### Message Schema (`models/Message.js`)
```javascript
const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  isRead: { type: Boolean, default: false }
});

module.exports = mongoose.model('Message', MessageSchema);
```

---

## 4. Local SQLite Schema (React Native Offline Cache)

- **`local_messages`**: `id (TEXT)`, `sender_id (TEXT)`, `recipient_id (TEXT)`, `content (TEXT)`, `created_at (TEXT)`, `is_read (INTEGER)`
- **`local_users`**: `id (TEXT)`, `username (TEXT)`, `display_name (TEXT)`

---

## 5. SMTP Setup (Nodemailer)

We will integrate SMTP email services in the backend:
```javascript
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || "587"),
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});
```
