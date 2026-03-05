// Check authentication
function checkAuth() {
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = 'login.html';
    }
    return token;
}

function main() {
    // Ensure userId is present
    const currentUserId = localStorage.getItem('userId');
    if (!currentUserId) {
        // If userId is missing, force logout and redirect
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        window.location.href = 'login.html';
        return;
    }

    // Generate random username if not exists
    function generateUsername() {
        const prefix = 'Anon';
        const randomNum = Math.floor(Math.random() * 10000);
        return `${prefix}${randomNum}`;
    }

    // Get or create username in localStorage
    function getUsername() {
        let username = localStorage.getItem('username');
        if (!username) {
            username = generateUsername();
            localStorage.setItem('username', username);
        }
        return username;
    }

    // Format timestamp
    function formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString();
    }

    // Create message element
    function createMessageElement(message, isSent = false) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;

        const messageInfo = document.createElement('div');
        messageInfo.className = 'message-info';
        messageInfo.textContent = `${message.senderId} • ${formatTimestamp(message.timestamp)}`;

        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        messageContent.textContent = message.content;

        messageDiv.appendChild(messageInfo);
        messageDiv.appendChild(messageContent);
        return messageDiv;
    }

    // Initialize chat
    const socket = io({
        auth: {
            token
        }
    });

    const chatMessages = document.getElementById('chatMessages');
    const messageInput = document.getElementById('messageInput');
    const sendButton = document.getElementById('sendButton');
    const username = document.getElementById('username');
    const logoutButton = document.getElementById('logoutButton');

    // Display user information
    username.textContent = localStorage.getItem('username');

    // Handle logout
    logoutButton.addEventListener('click', () => {
        localStorage.removeItem('token');
        localStorage.removeItem('userId');
        localStorage.removeItem('username');
        window.location.href = 'login.html';
    });

    // Load previous messages
    fetch('/api/messages', {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    })
    .then(response => response.json())
    .then(messages => {
        messages.forEach(message => {
            // Compare senderId with currentUserId for alignment
            const messageElement = createMessageElement(
                message,
                message.senderId === currentUserId
            );
            chatMessages.appendChild(messageElement);
        });
        chatMessages.scrollTop = chatMessages.scrollHeight;
    })
    .catch(error => {
        console.error('Error loading messages:', error);
        if (error.status === 401) {
            window.location.href = 'login.html';
        }
    });

    // Handle new messages
    socket.on('newMessage', (message) => {
        // Compare senderId with currentUserId for alignment
        const messageElement = createMessageElement(
            message,
            message.senderId === currentUserId
        );
        chatMessages.appendChild(messageElement);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    });

    // Send message
    function sendMessage() {
        const content = messageInput.value.trim();
        if (content) {
            socket.emit('sendMessage', {
                senderId: currentUserId,
                content: content
            });
            messageInput.value = '';
        }
    }

    // Event listeners
    sendButton.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
}

const token = checkAuth();
if (token) {
    main();
} 