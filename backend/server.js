require('dotenv').config();
const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const { router: authRouter, verifyToken } = require('./routes/auth');
const User = require('./models/User');
const Message = require('./models/Message');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/chatapp';
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretjwtkey123';

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRouter);

// REST API for fetching message history
app.get('/api/messages/:otherUserId', verifyToken, async (req, res) => {
  try {
    const currentUserId = req.userId;
    const { otherUserId } = req.params;

    const messages = await Message.find({
      $or: [
        { sender: currentUserId, recipient: otherUserId },
        { sender: otherUserId, recipient: currentUserId }
      ]
    })
    .sort({ createdAt: 1 })
    .populate('sender', 'username displayName')
    .populate('recipient', 'username displayName');

    return res.json(messages);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to retrieve messages', error: error.message });
  }
});

// REST API to get chats directory (conversations list)
app.get('/api/chats', verifyToken, async (req, res) => {
  try {
    const currentUserId = req.userId;
    
    // Find all users the current user has chatted with
    const senders = await Message.distinct('sender', { recipient: currentUserId });
    const recipients = await Message.distinct('recipient', { sender: currentUserId });
    
    const userIds = [...new Set([...senders, ...recipients])].filter(id => id.toString() !== currentUserId);
    
    const chatUsers = await User.find({ _id: { $in: userIds } }).select('username displayName about');
    
    // For each user, get the last message
    const conversations = await Promise.all(chatUsers.map(async (user) => {
      const lastMessage = await Message.findOne({
        $or: [
          { sender: currentUserId, recipient: user._id },
          { sender: user._id, recipient: currentUserId }
        ]
      })
      .sort({ createdAt: -1 })
      .populate('sender', 'username displayName');

      return {
        user,
        lastMessage
      };
    }));

    // Sort by latest message date
    conversations.sort((a, b) => {
      const dateA = a.lastMessage ? new Date(a.lastMessage.createdAt) : new Date(0);
      const dateB = b.lastMessage ? new Date(b.lastMessage.createdAt) : new Date(0);
      return dateB - dateA;
    });

    return res.json(conversations);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch conversations', error: error.message });
  }
});

// Socket.io Real-Time Connection
const onlineUsers = new Map(); // userId -> socketId

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication error: Token missing'));

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return next(new Error('Authentication error: Invalid Token'));
    socket.userId = decoded.id;
    next();
  });
});

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.userId}`);
  onlineUsers.set(socket.userId, socket.id);

  // Send status update: broadcast user online status
  socket.broadcast.emit('user_status', { userId: socket.userId, status: 'online' });

  // Handle incoming message
  socket.on('send_message', async (data, callback) => {
    try {
      const { recipientId, content } = data;
      if (!recipientId || !content) return;

      const message = new Message({
        sender: socket.userId,
        recipient: recipientId,
        content
      });

      await message.save();

      // Populate sender details for recipient
      const populatedMessage = await message.populate('sender', 'username displayName');

      // Send to recipient if online
      const recipientSocketId = onlineUsers.get(recipientId);
      if (recipientSocketId) {
        io.to(recipientSocketId).emit('receive_message', populatedMessage);
      }

      // Confirm back to sender with DB-saved message (includes ID, timestamp)
      if (callback) callback({ success: true, message: populatedMessage });

    } catch (err) {
      console.error('Socket error sending message:', err.message);
      if (callback) callback({ success: false, error: err.message });
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.userId}`);
    onlineUsers.delete(socket.userId);
    socket.broadcast.emit('user_status', { userId: socket.userId, status: 'offline' });
  });
});

// Connect DB & Start Server
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('MongoDB connected successfully.');
    server.listen(PORT, () => {
      console.log(`Express and Socket.io server running on http://localhost:${PORT}`);
    });
  })
  .catch(err => {
    console.error('Database connection failed:', err.message);
  });
