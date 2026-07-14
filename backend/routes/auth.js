const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendEmail } = require('../utils/smtp');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkey123';

// Verify Token Middleware
const verifyToken = (req, res, next) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(403).json({ message: 'No token provided' });

  // Handle "Bearer <token>"
  const tokenString = token.startsWith('Bearer ') ? token.slice(7, token.length) : token;

  jwt.verify(tokenString, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ message: 'Unauthorized access' });
    req.userId = decoded.id;
    next();
  });
};

// Check username availability
router.get('/check-username/:username', async (req, res) => {
  try {
    const username = req.params.username.toLowerCase();
    if (username.length < 3) {
      return res.json({ available: false, message: 'Username must be at least 3 characters' });
    }
    const user = await User.findOne({ username });
    return res.json({ available: !user });
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Register
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, displayName } = req.body;

    // Check if user already exists
    const emailExists = await User.findOne({ email: email.toLowerCase() });
    if (emailExists) return res.status(400).json({ message: 'Email already registered' });

    const usernameExists = await User.findOne({ username: username.toLowerCase() });
    if (usernameExists) return res.status(400).json({ message: 'Username is taken' });

    // Hash Password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create User
    const user = new User({
      username,
      email,
      password: hashedPassword,
      displayName
    });

    await user.save();

    // Send Welcome Email
    try {
      await sendEmail(
        user.email,
        'Welcome to ChatApp!',
        `Hi ${user.displayName},\n\nWelcome to ChatApp! Your account has been successfully created with the username: ${user.username}.\n\nBest,\nChatApp Team`
      );
    } catch (mailErr) {
      console.error('Failed to send welcome email upon registration:', mailErr.message);
    }

    // Return JWT
    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });
    return res.status(201).json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        displayName: user.displayName,
        about: user.about
      }
    });

  } catch (error) {
    return res.status(500).json({ message: 'Registration failed', error: error.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(400).json({ message: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });
    return res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        displayName: user.displayName,
        about: user.about
      }
    });
  } catch (error) {
    return res.status(500).json({ message: 'Login failed', error: error.message });
  }
});

// Search users
router.get('/users/search', verifyToken, async (req, res) => {
  try {
    const { query } = req.query;
    if (!query) return res.json([]);

    const users = await User.find({
      $or: [
        { username: { $regex: query, $options: 'i' } },
        { displayName: { $regex: query, $options: 'i' } }
      ],
      _id: { $ne: req.userId } // Exclude self
    }).select('username displayName about');

    return res.json(users);
  } catch (error) {
    return res.status(500).json({ message: 'Search failed', error: error.message });
  }
});

// Get profile
router.get('/profile', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json(user);
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
});

// Update profile (displayName, about)
router.patch('/profile', verifyToken, async (req, res) => {
  try {
    const { displayName, about } = req.body;
    const updates = {};
    if (displayName) updates.displayName = displayName;
    if (about !== undefined) updates.about = about;

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: updates },
      { new: true, select: '-password' }
    );
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json(user);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = { router, verifyToken };

