const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const OmegleRoom = require('./models/OmegleRoom');
const OmegleMessage = require('./models/OmegleMessage');
const RecentChat = require('./models/RecentChat');
require('dotenv').config();

const app = express();
const server = http.createServer(app);

// --- CORS Configuration ---
// CORS setup for same-server hosting (frontend and backend on same domain)
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    // For same-server hosting, allow all origins from the same domain
    // This is safe because frontend and backend are on the same server
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

const io = socketIo(server, {
  cors: {
    origin: true, // Allow all origins for same-server hosting
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
  }
});

// Middleware
app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.static('public'));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/anonymous-chat', {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => {
  console.log('✅ MongoDB connected successfully');
})
.catch(err => {
  console.error('❌ MongoDB connection error:', err);
});


// Message Schema
const messageSchema = new mongoose.Schema({
  senderId: String,
  content: String,
  timestamp: { type: Date, default: Date.now }
});

const Message = mongoose.model('Message', messageSchema);

// Authentication Middleware
const authenticateToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  console.log('Received token:', token);
  
  if (!token) {
    return res.status(401).json({ error: 'Access denied' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
    if (err) {
      console.log('JWT error:', err);
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Authentication Routes
app.post('/api/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    console.log("Received data:", username, email); // ✅

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      console.log("User already exists");
      return res.status(400).json({ error: 'User already exists' });
    }

    const user = new User({ username, email, password });
    await user.save();
    console.log("User saved:", user); // ✅

    const token = jwt.sign(
      { userId: user.userId, username: user.username },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '30d' }
    );

    console.log("Generated token:", token); // ✅

    res.status(201).json({ token, userId: user.userId, username: user.username });
  } catch (error) {
    console.error('Registration error:', error); // ✅
    res.status(500).json({ error: 'Internal Server Error' });
  }
});


app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ error: 'User not found' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid password' });
    }

    // FIX: Use user.userId (custom field) in the token
    const token = jwt.sign(
      { userId: user.userId, username: user.username },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '30d' }
    );

    res.json({ token, userId: user.userId, username: user.username });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Error logging in' });
  }
});

// Protected Routes
app.get('/api/messages', authenticateToken, async (req, res) => {
  try {
    const messages = await Message.find().sort({ timestamp: -1 }).limit(50);
    res.json(messages.reverse());
  } catch (error) {
    res.status(500).json({ error: 'Error fetching messages' });
  }
});

// --- Omegle-style Anonymous Chat Logic ---
const waitingQueue = [];
const userRoomMap = {};
const rooms = {}; // { roomId: [socketId1, socketId2] }
const socketIdToUserId = {};
const userIdToSocketId = {}; // Map userId to socket.id for direct messaging

async function pairUsers() {
  if (waitingQueue.length >= 2) {
    const socketId1 = waitingQueue.shift();
    const socketId2 = waitingQueue.shift();
    const roomId = `room_${socketId1}_${socketId2}_${Date.now()}`;
    rooms[roomId] = [socketId1, socketId2];
    userRoomMap[socketId1] = roomId;
    userRoomMap[socketId2] = roomId;
    // Store room in MongoDB
    OmegleRoom.create({ roomId, userIds: [socketId1, socketId2] });
    // Fetch user info
    const user1 = await User.findOne({ userId: socketIdToUserId[socketId1] });
    const user2 = await User.findOne({ userId: socketIdToUserId[socketId2] });
    io.to(socketId1).emit('chatStarted', {
      roomId,
      partner: socketId2,
      partnerUserId: socketIdToUserId[socketId2],
      partnerUsername: user2 ? user2.username : 'Stranger'
    });
    io.to(socketId2).emit('chatStarted', {
      roomId,
      partner: socketId1,
      partnerUserId: socketIdToUserId[socketId1],
      partnerUsername: user1 ? user1.username : 'Stranger'
    });
  }
}

io.on('connection', (socket) => {
  console.log('New client connected');

  // Register userId for this socket
  socket.on('registerUserId', (userId) => {
    socketIdToUserId[socket.id] = userId;
    userIdToSocketId[userId] = socket.id;
  });

  // --- Omegle events ---
  socket.on('startChat', async () => {
    // If already in a room, ignore
    if (userRoomMap[socket.id]) return;
    // Add to waiting queue if not already waiting
    if (!waitingQueue.includes(socket.id)) {
      waitingQueue.push(socket.id);
    }
    await pairUsers();
    // If not paired, notify waiting
    if (!userRoomMap[socket.id]) {
      socket.emit('waitingForPartner');
    }
  });

  socket.on('chatMessage', async (data) => {
    const { roomId, senderId, partnerId, content } = data;

    if (!roomId || !senderId || !partnerId || !content) {
        return; // Invalid data, do nothing
    }
    
    // Ensure the sender is in the specified room
    const room = rooms[roomId];
    if (!room || !room.includes(socket.id)) {
        return; 
    }

    // Store message in MongoDB with the permanent userId
    await OmegleMessage.create({
        roomId,
        senderId,
        content
    });

    // Update recent chats for both users
    const updatePayload = {
        lastMessage: content,
        timestamp: new Date(),
        chatType: 'random',
        roomId
    };
    await RecentChat.findOneAndUpdate({ userId: senderId, partnerId }, updatePayload, { upsert: true });
    await RecentChat.findOneAndUpdate({ userId: partnerId, partnerId: senderId }, updatePayload, { upsert: true });
    
    // Send message to the other user in the room
    const partnerSocketId = room.find(sid => sid !== socket.id);
    if (partnerSocketId) {
      io.to(partnerSocketId).emit('chatMessage', { from: senderId, content: data.content, roomId });
    }
  });

  socket.on('skip', async () => {
    const roomId = userRoomMap[socket.id];
    if (roomId && rooms[roomId]) {
      // Notify partner and remove both from room
      rooms[roomId].forEach(sid => {
        if (sid !== socket.id) {
          io.to(sid).emit('partnerLeft');
          delete userRoomMap[sid];
        }
      });
      delete rooms[roomId];
      delete userRoomMap[socket.id];
    }
    // Add user back to waiting queue and try to pair again
    if (!waitingQueue.includes(socket.id)) {
      waitingQueue.push(socket.id);
    }
    await pairUsers();
    if (!userRoomMap[socket.id]) {
      socket.emit('waitingForPartner');
    }
  });

  socket.on('disconnect', () => {
    // Remove from waiting queue if present
    const idx = waitingQueue.indexOf(socket.id);
    if (idx !== -1) waitingQueue.splice(idx, 1);

    // If in a room, notify partner and clean up
    const roomId = userRoomMap[socket.id];
    if (roomId && rooms[roomId]) {
      rooms[roomId].forEach(sid => {
        if (sid !== socket.id) {
          io.to(sid).emit('partnerLeft');
          delete userRoomMap[sid];
        }
      });
      delete rooms[roomId];
      delete userRoomMap[socket.id];
    }
    
    // Clean up our userId maps
    const userId = socketIdToUserId[socket.id];
    if (userId) {
        delete userIdToSocketId[userId];
        delete socketIdToUserId[socket.id];
    }
    console.log('Client disconnected');
  });

  // Send last 50 messages to new users
  Message.find().sort({ timestamp: -1 }).limit(50).then(messages => {
    socket.emit('loadMessages', messages.reverse());
  });

  // Handle new messages
  socket.on('sendMessage', async (data) => {
    const message = new Message({
      senderId: data.senderId,
      content: data.content
    });

    await message.save();
    io.emit('newMessage', message);
  });

  // Join a private room
  socket.on('joinPrivateRoom', ({ roomId }) => {
    socket.join(roomId);
  });

  // Private message event
  socket.on('privateMessage', async (data) => {
    // data: { roomId, senderId, content }
    if (!data.roomId || !data.senderId || !data.content) return;
    
    // Save message
    await PrivateMessage.create({
      roomId: data.roomId,
      senderId: data.senderId,
      content: data.content
    });

    // Correctly extract receiverId from roomId
    const users = data.roomId.split('_');
    const receiverId = users.find(id => id !== data.senderId);

    if (!receiverId) return; // Exit if partner can't be determined

    // Update recent chats for both users
    const updatePayload = {
      lastMessage: data.content,
      timestamp: new Date(),
      chatType: 'friend',
      roomId: data.roomId
    };
    await RecentChat.findOneAndUpdate({ userId: data.senderId, partnerId: receiverId }, updatePayload, { upsert: true });
    await RecentChat.findOneAndUpdate({ userId: receiverId, partnerId: data.senderId }, updatePayload, { upsert: true });

    // Emit to all in room (including sender)
    io.to(data.roomId).emit('privateMessage', {
      roomId: data.roomId,
      senderId: data.senderId,
      content: data.content
    });

    // Send a notification to the receiver if they are online
    const receiverSocketId = userIdToSocketId[receiverId];
    if (receiverSocketId) {
        const sender = await User.findOne({ userId: data.senderId });
        if (sender) {
            io.to(receiverSocketId).emit('privateMessageNotification', {
                senderUsername: sender.username,
                message: data.content,
                roomId: data.roomId
            });
        }
    }
  });
});

// --- Real-time User Count ---
setInterval(() => {
    const onlineCount = Object.keys(userIdToSocketId).length;
    io.emit('updateOnlineCount', onlineCount);
}, 5000); // Broadcast every 5 seconds

// --- Settings Endpoints ---

// Update Profile
app.post('/api/settings/profile', authenticateToken, async (req, res) => {
    const { username, email } = req.body;
    const userId = req.user.userId;

    try {
        const user = await User.findOne({ userId });
        if (!user) return res.status(404).json({ error: 'User not found' });

        // Check for uniqueness if username/email is being changed
        if (username && username !== user.username) {
            const existing = await User.findOne({ username });
            if (existing) return res.status(400).json({ error: 'Username is already taken.' });
            user.username = username;
        }
        if (email && email !== user.email) {
            const existing = await User.findOne({ email });
            if (existing) return res.status(400).json({ error: 'Email is already in use.' });
            user.email = email;
        }

        await user.save();
        res.json({ success: true, message: 'Profile updated successfully.', user: { username: user.username, email: user.email } });
    } catch (err) {
        res.status(500).json({ error: 'Error updating profile.' });
    }
});

// Change Password
app.post('/api/settings/password', authenticateToken, async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.userId;

    try {
        const user = await User.findOne({ userId });
        if (!user) return res.status(404).json({ error: 'User not found' });

        // Verify current password
        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) return res.status(400).json({ error: 'Incorrect current password.' });

        // Set new password
        user.password = newPassword;
        await user.save();

        res.json({ success: true, message: 'Password changed successfully.' });
    } catch (err) {
        res.status(500).json({ error: 'Error changing password.' });
    }
});

// Delete Account
app.delete('/api/settings/account', authenticateToken, async (req, res) => {
    const { password } = req.body;
    const userId = req.user.userId;

    try {
        const user = await User.findOne({ userId });
        if (!user) return res.status(404).json({ error: 'User not found.' });
        
        // Verify password before deletion
        const isMatch = await user.comparePassword(password);
        if (!isMatch) return res.status(400).json({ error: 'Incorrect password. Cannot delete account.' });

        // Perform deletion
        await User.deleteOne({ userId });

        // Optional: Clean up other user-related data (messages, friends lists, etc.)
        // This is a complex task and depends on app requirements. For now, we just delete the user.

        res.json({ success: true, message: 'Account deleted successfully.' });
    } catch (err) {
        res.status(500).json({ error: 'Error deleting account.' });
    }
});

// --- Friend System Endpoints ---
// Send a friend request
app.post('/api/friends/request', authenticateToken, async (req, res) => {
  const { toUserId } = req.body;
  const fromUserId = req.user.userId;
  
  console.log('Friend request - fromUserId:', fromUserId, 'toUserId:', toUserId);
  
  if (toUserId === fromUserId) return res.status(400).json({ error: 'Cannot send request to yourself' });
  
  try {
    const toUser = await User.findOne({ userId: toUserId });
    const fromUser = await User.findOne({ userId: fromUserId });
    
    console.log('Found toUser:', toUser ? toUser.username : 'NOT FOUND');
    console.log('Found fromUser:', fromUser ? fromUser.username : 'NOT FOUND');
    
    if (!toUser) return res.status(404).json({ error: 'User not found' });
    if (toUser.friends.includes(fromUserId)) return res.status(400).json({ error: 'Already friends' });
    if (toUser.friendRequests.includes(fromUserId)) return res.status(400).json({ error: 'Request already sent' });
    
    toUser.friendRequests.push(fromUserId);
    await toUser.save();
    
    console.log('Friend request sent successfully');
    res.json({ success: true, message: 'Friend request sent' });
  } catch (err) {
    console.error('Error sending friend request:', err);
    res.status(500).json({ error: 'Error sending friend request' });
  }
});

// Accept a friend request
app.post('/api/friends/accept', authenticateToken, async (req, res) => {
  const { fromUserId } = req.body;
  const toUserId = req.user.userId;
  try {
    const toUser = await User.findOne({ userId: toUserId });
    const fromUser = await User.findOne({ userId: fromUserId });
    if (!toUser || !fromUser) return res.status(404).json({ error: 'User not found' });
    if (!toUser.friendRequests.includes(fromUserId)) return res.status(400).json({ error: 'No such friend request' });
    // Add each other as friends
    toUser.friends.push(fromUserId);
    fromUser.friends.push(toUserId);
    // Remove request
    toUser.friendRequests = toUser.friendRequests.filter(id => id !== fromUserId);
    await toUser.save();
    await fromUser.save();
    res.json({ success: true, message: 'Friend request accepted' });
  } catch (err) {
    res.status(500).json({ error: 'Error accepting friend request' });
  }
});

// Get friend list
app.get('/api/friends/list', authenticateToken, async (req, res) => {
  const userId = req.user.userId;
  console.log('Friends list request for userId:', userId);
  
  try {
    const user = await User.findOne({ userId });
    if (!user) {
      console.log('User not found for friends list:', userId);
      return res.status(404).json({ error: 'User not found' });
    }
    
    console.log('User friends array:', user.friends);
    
    // Optionally, populate friend usernames
    const friends = await User.find({ userId: { $in: user.friends } }, 'userId username');
    console.log('Found friends:', friends.length, friends.map(f => f.username));
    
    res.json({ friends });
  } catch (err) {
    console.error('Error fetching friends:', err);
    res.status(500).json({ error: 'Error fetching friends' });
  }
});

// Get current user profile (for friendRequests)
app.get('/api/profile', authenticateToken, async (req, res) => {
  const userId = req.user.userId;
  console.log('Profile request for userId:', userId);
  
  try {
    const user = await User.findOne({ userId });
    if (!user) {
      console.log('User not found for userId:', userId);
      return res.status(404).json({ error: 'User not found' });
    }
    
    console.log('User found:', user.username, 'Friend requests:', user.friendRequests.length, 'Friends:', user.friends.length);
    
    res.json({
      userId: user.userId,
      username: user.username,
      friendRequests: user.friendRequests
    });
  } catch (err) {
    console.error('Error fetching profile:', err);
    res.status(500).json({ error: 'Error fetching profile' });
  }
});

// Get user info by userId (for displaying friend request senders)
app.get('/api/user/:userId', authenticateToken, async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.params.userId });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ userId: user.userId, username: user.username });
  } catch (err) {
    res.status(500).json({ error: 'Error fetching user' });
  }
});

// --- Private Friend Chat ---
const PrivateMessage = mongoose.model('PrivateMessage', new mongoose.Schema({
  roomId: String,
  senderId: String,
  content: String,
  timestamp: { type: Date, default: Date.now }
}));

// REST: Get private chat history
app.get('/api/private-messages/:roomId', authenticateToken, async (req, res) => {
  try {
    const messages = await PrivateMessage.find({ roomId: req.params.roomId }).sort({ timestamp: 1 });
    res.json({ messages });
  } catch (err) {
    res.status(500).json({ error: 'Error fetching private messages' });
  }
});

// --- Recent Chats Endpoints ---
app.get('/api/recent-chats', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const recentChats = await RecentChat.find({ userId })
      .sort({ timestamp: -1 })
      .limit(10);

    // Get user details for each chat partner
    const partnerIds = recentChats.map(chat => chat.partnerId);
    const partners = await User.find(
      { userId: { $in: partnerIds } },
      'userId username'
    );

    const partnerMap = {};
    partners.forEach(partner => {
      partnerMap[partner.userId] = partner;
    });

    const formattedChats = recentChats.map(chat => ({
      partnerId: chat.partnerId,
      partnerName: partnerMap[chat.partnerId]?.username || 'Unknown User',
      lastMessage: chat.lastMessage,
      timestamp: chat.timestamp,
      chatType: chat.chatType,
      roomId: chat.roomId
    }));

    res.json({ recentChats: formattedChats });
  } catch (err) {
    console.error('Error fetching recent chats:', err);
    res.status(500).json({ error: 'Error fetching recent chats' });
  }
});

// Debug endpoint to check all users (remove in production)
app.get('/api/debug/users', async (req, res) => {
  try {
    const users = await User.find({}, 'userId username email friends friendRequests');
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: 'Error fetching users' });
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
}); 