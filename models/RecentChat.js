const mongoose = require('mongoose');

const recentChatSchema = new mongoose.Schema({
    userId: { type: String, required: true }, // User whose recent chat this is
    partnerId: { type: String, required: true }, // The other user in the chat
    lastMessage: { type: String, required: true }, // Content of the last message
    timestamp: { type: Date, default: Date.now }, // When the last message was sent
    chatType: { type: String, enum: ['friend', 'random'], required: true }, // Type of chat
    roomId: { type: String } // Optional - only for active random chats
});

// Compound index to ensure uniqueness and fast lookups
recentChatSchema.index({ userId: 1, partnerId: 1 }, { unique: true });

module.exports = mongoose.model('RecentChat', recentChatSchema); 