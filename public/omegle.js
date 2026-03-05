// Omegle-style Anonymous Chat Frontend

const socket = io();
const userId = localStorage.getItem('userId');

// UI Elements
const startScreen = document.getElementById('startScreen');
const chatView = document.getElementById('chatView');
const startChatButton = document.getElementById('startChatButton');
const skipButton = document.getElementById('skipButton');
const logoutButton = document.getElementById('logoutButton');
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const partnerUsernameEl = document.getElementById('partnerUsername');
const friendRequestBtn = document.getElementById('friendRequestBtn');

let currentRoomId = null;
let partnerId = null;

// --- Initial Setup ---
if (!userId) {
    window.location.href = 'register.html';
} else {
    socket.emit('registerUserId', userId);
}

// --- Mobile-specific improvements ---
// Prevent zoom on double tap
let lastTouchEnd = 0;
document.addEventListener('touchend', function (event) {
    const now = (new Date()).getTime();
    if (now - lastTouchEnd <= 300) {
        event.preventDefault();
    }
    lastTouchEnd = now;
}, false);

// Auto-resize input on mobile
messageInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 100) + 'px';
});

// Focus input when chat starts (mobile-friendly)
function focusInput() {
    setTimeout(() => {
        messageInput.focus();
        // Scroll to bottom to ensure input is visible
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }, 100);
}

// --- UI Management ---
function showStartScreen(message = 'Click the button to find a random stranger to chat with.') {
    startScreen.classList.remove('hidden');
    chatView.classList.add('hidden');
    startScreen.querySelector('p').textContent = message;
}

function showChatView() {
    startScreen.classList.add('hidden');
    chatView.classList.remove('hidden');
    friendRequestBtn.textContent = 'Add Friend';
    friendRequestBtn.disabled = false;
    focusInput(); // Auto-focus input on mobile
}

function showWaiting() {
    partnerUsernameEl.textContent = 'Connecting...';
    chatMessages.innerHTML = '';
    showChatView();
    appendSystemMessage('Searching for a partner...');
}

// --- Event Listeners ---
startChatButton.addEventListener('click', () => {
    startChatButton.disabled = true;
    startChatButton.textContent = 'Searching...';
    socket.emit('startChat');
});

skipButton.addEventListener('click', () => {
    socket.emit('skip');
});

logoutButton.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('username');
    window.location.href = 'login.html';
});

sendButton.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

// Mobile-specific: Send on blur if there's content
messageInput.addEventListener('blur', () => {
    if (messageInput.value.trim() && currentRoomId && partnerId) {
        sendMessage();
    }
});

// --- Messaging ---
function sendMessage() {
    const content = messageInput.value.trim();
    if (content && currentRoomId && partnerId) {
        appendMessage('You', content, true);
        socket.emit('chatMessage', {
            content,
            roomId: currentRoomId,
            senderId: userId,
            partnerId: partnerId
        });
        messageInput.value = '';
        messageInput.style.height = 'auto'; // Reset height
        focusInput(); // Keep focus for mobile
    }
}

function scrollChatToBottom() {
    setTimeout(() => {
        chatMessages.scrollTop = chatMessages.scrollHeight + 100;
    }, 50);
}

function scrollLastMessageIntoView() {
    const messages = chatMessages.querySelectorAll('.message, .system-message');
    if (messages.length > 0) {
        const last = messages[messages.length - 1];
        last.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function appendMessage(sender, content, isSent) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
    
    const bubbleDiv = document.createElement('div');
    bubbleDiv.className = 'message-bubble';
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.textContent = content;

    bubbleDiv.appendChild(contentDiv);
    messageDiv.appendChild(bubbleDiv);
    chatMessages.appendChild(messageDiv);
    scrollLastMessageIntoView();
}

function appendSystemMessage(content) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'system-message';
    messageDiv.textContent = content;
    chatMessages.appendChild(messageDiv);
    scrollLastMessageIntoView();
}

// Also scroll on input focus (for mobile)
messageInput.addEventListener('focus', scrollLastMessageIntoView);

// --- Socket.IO Event Handlers ---
socket.on('waitingForPartner', () => {
    showWaiting();
    // Always enable skip and add friend buttons when waiting
    skipButton.disabled = false;
    friendRequestBtn.disabled = false;
    friendRequestBtn.textContent = 'Add Friend';
});

socket.on('chatStarted', ({ roomId, partner, partnerUserId, partnerUsername }) => {
    currentRoomId = roomId;
    partnerId = partnerUserId;
    partnerUsernameEl.textContent = partnerUsername || 'Stranger';
    chatMessages.innerHTML = '';
    appendSystemMessage('You are now connected. Say hi!');
    showChatView();
    // Always enable skip and add friend buttons after chat starts
    skipButton.disabled = false;
    friendRequestBtn.disabled = false;
    friendRequestBtn.textContent = 'Add Friend';
});

socket.on('chatMessage', ({ content }) => {
    appendMessage('Partner', content, false);
});

socket.on('partnerLeft', () => {
    appendSystemMessage('Your partner has left. Searching for a new one...');
    partnerUsernameEl.textContent = 'Connecting...';
    socket.emit('startChat'); // Automatically look for a new chat
});

// --- Friend Request Logic ---
friendRequestBtn.addEventListener('click', async () => {
    if (!partnerId) return;
    friendRequestBtn.disabled = true;
    friendRequestBtn.textContent = 'Sending...';
    try {
        const res = await fetchWithAuth('/api/friends/request', {
            method: 'POST',
            body: JSON.stringify({ toUserId: partnerId })
        });
        const data = await res.json();
        if (res.ok) {
            friendRequestBtn.textContent = 'Request Sent!';
        } else {
            friendRequestBtn.textContent = data.error || 'Error';
            setTimeout(() => {
                friendRequestBtn.textContent = 'Add Friend';
                friendRequestBtn.disabled = false;
            }, 2500);
        }
    } catch (err) {
        friendRequestBtn.textContent = 'Error';
         setTimeout(() => {
            friendRequestBtn.textContent = 'Add Friend';
            friendRequestBtn.disabled = false;
        }, 2500);
    }
});

// --- Initial Page Load ---
showStartScreen(); 