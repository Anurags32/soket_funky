import express from 'express';
import http from 'http';
import { Server } from 'socket.io';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", 
    methods: ["GET", "POST"]
  }
});

const PORT = 8000;

// Store connected users and their socket IDs
const connectedUsers = new Map();

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // User joins with their user ID
  socket.on('join', (userId) => {
    connectedUsers.set(userId, socket.id);
    socket.userId = userId;

    // Broadcast user online status
    socket.broadcast.emit('user_online', userId);

    // Send current online users to the new user
    const onlineUsers = Array.from(connectedUsers.keys());
    socket.emit('online_users', onlineUsers);

    console.log(`User ${userId} joined. Online users:`, onlineUsers);
  });

  // Handle private messages
  socket.on('private_message', (data) => {
    const { to, message } = data;
    const targetSocketId = connectedUsers.get(to);

    if (targetSocketId) {
      io.to(targetSocketId).emit('private_message', {
        from: socket.userId,
        message,
        timestamp: new Date().toISOString()
      });
    }
  });

  // Handle group messages
  socket.on('group_message', (data) => {
    const { room, message } = data;
    socket.to(room).emit('group_message', {
      from: socket.userId,
      message,
      room,
      timestamp: new Date().toISOString()
    });
  });

  // Join room for group chat
  socket.on('join_room', (room) => {
    socket.join(room);
    console.log(`User ${socket.userId} joined room: ${room}`);
  });

  // Leave room
  socket.on('leave_room', (room) => {
    socket.leave(room);
    console.log(`User ${socket.userId} left room: ${room}`);
  });

  // WebRTC signaling for calls
  socket.on('offer', (data) => {
    const { to, offer } = data;
    const targetSocketId = connectedUsers.get(to);
    if (targetSocketId) {
      io.to(targetSocketId).emit('offer', {
        from: socket.userId,
        offer
      });
    }
  });

  socket.on('answer', (data) => {
    const { to, answer } = data;
    const targetSocketId = connectedUsers.get(to);
    if (targetSocketId) {
      io.to(targetSocketId).emit('answer', {
        from: socket.userId,
        answer
      });
    }
  });

  socket.on('ice_candidate', (data) => {
    const { to, candidate } = data;
    const targetSocketId = connectedUsers.get(to);
    if (targetSocketId) {
      io.to(targetSocketId).emit('ice_candidate', {
        from: socket.userId,
        candidate
      });
    }
  });

  // Handle call initiation
  socket.on('call_user', (data) => {
    const { to, callType } = data; // callType: 'audio' or 'video'
    const targetSocketId = connectedUsers.get(to);
    if (targetSocketId) {
      io.to(targetSocketId).emit('incoming_call', {
        from: socket.userId,
        callType
      });
    }
  });

  // Handle call acceptance
  socket.on('accept_call', (data) => {
    const { to } = data;
    const targetSocketId = connectedUsers.get(to);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call_accepted');
    }
  });

  // Handle call rejection
  socket.on('reject_call', (data) => {
    const { to } = data;
    const targetSocketId = connectedUsers.get(to);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call_rejected');
    }
  });

  // Handle call end
  socket.on('end_call', (data) => {
    const { to } = data;
    const targetSocketId = connectedUsers.get(to);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call_ended');
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    if (socket.userId) {
      connectedUsers.delete(socket.userId);
      socket.broadcast.emit('user_offline', socket.userId);
      console.log(`User ${socket.userId} disconnected. Online users:`, Array.from(connectedUsers.keys()));
    }
  });
});

server.listen(PORT, () => {
  console.log(`Socket.IO server running on port ${PORT}`);
});