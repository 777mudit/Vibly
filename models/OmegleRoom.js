const mongoose = require('mongoose');

const omegleRoomSchema = new mongoose.Schema({
    roomId: { type: String, required: true, unique: true },
    userIds: [{ type: String, required: true }],
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('OmegleRoom', omegleRoomSchema); 