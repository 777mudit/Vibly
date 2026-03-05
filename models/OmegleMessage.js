const mongoose = require('mongoose');

const omegleMessageSchema = new mongoose.Schema({
    roomId: { type: String, required: true },
    senderId: { type: String, required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('OmegleMessage', omegleMessageSchema); 