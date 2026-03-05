// public/friends-app.js
document.addEventListener('DOMContentLoaded', () => {
    const socket = io();
    const userId = localStorage.getItem('userId');
    if (!userId) {
        window.location.href = 'register.html';
        return;
    }

    // --- DOM Elements ---
    const friendsListEl = document.getElementById('friendsList');
    const placeholderEl = document.getElementById('placeholder');
    const chatViewEl = document.getElementById('chatView');
    const chatPartnerNameEl = document.getElementById('chatPartnerName');
    const chatMessagesEl = document.getElementById('chatMessages');
    const messageInput = document.getElementById('messageInput');
    const sendButton = document.getElementById('sendButton');
    const backToFriendsListBtn = document.getElementById('backToFriendsList');
    const mainContainer = document.querySelector('.main-container');
    const backBtn = document.getElementById('backToDashboard');

    let activeChat = {
        friendId: null,
        roomId: null
    };

    // --- Initial Load ---
    loadFriendsList();
    
    // --- Main Functions ---
    async function loadFriendsList() {
        const res = await fetchWithAuth('/api/friends/list');
        const data = await res.json();
        friendsListEl.innerHTML = '';
        if (data.friends && data.friends.length > 0) {
            // Fetch profile pictures for each friend
            for (const friend of data.friends) {
                let profilePicture = '/images/default-profile.png';
                try {
                    const userRes = await fetchWithAuth(`/api/user/${friend.userId}`);
                    const userData = await userRes.json();
                    if (userData.profilePicture) {
                        profilePicture = userData.profilePicture;
                    }
                } catch (e) {}
                const friendItem = createFriendElement(friend, profilePicture);
                friendItem.addEventListener('click', () => openChat(friend));
                friendsListEl.appendChild(friendItem);
            }
        } else {
            friendsListEl.innerHTML = '<p style="text-align:center; color: #667781; padding: 20px;">No friends yet. Find some in random chat!</p>';
        }
    }

    async function openChat(friend) {
        // Mark friend as active
        document.querySelectorAll('.friend-item').forEach(el => el.classList.remove('active'));
        document.querySelector(`.friend-item[data-userid="${friend.userId}"]`).classList.add('active');

        // Setup active chat info
        activeChat.friendId = friend.userId;
        activeChat.roomId = [userId, friend.userId].sort().join('_');
        
        // Show chat view
        placeholderEl.classList.add('hidden');
        chatViewEl.classList.remove('hidden');
        chatPartnerNameEl.textContent = friend.username;
        
        // Mobile view handling: slide the view
        if (window.innerWidth <= 768) {
            mainContainer.classList.add('chat-active');
        }

        // Load chat history
        chatMessagesEl.innerHTML = '<p style="text-align:center; color: #667781;">Loading messages...</p>';
        const res = await fetchWithAuth(`/api/private-messages/${activeChat.roomId}`);
        const data = await res.json();
        chatMessagesEl.innerHTML = '';
        if (data.messages && data.messages.length > 0) {
            data.messages.forEach(msg => {
                appendMessage(msg.content, msg.senderId === userId);
            });
        }
        
        // Join socket room
        socket.emit('joinPrivateRoom', { roomId: activeChat.roomId });
    }

    function sendMessage() {
        const content = messageInput.value.trim();
        if (content && activeChat.roomId) {
            socket.emit('privateMessage', { 
                roomId: activeChat.roomId, 
                senderId: userId, 
                content 
            });
            messageInput.value = '';
        }
    }

    // --- UI Helpers ---
    function createFriendElement(friend, profilePicture) {
        const friendItem = document.createElement('div');
        friendItem.className = 'friend-item';
        friendItem.dataset.userid = friend.userId;
        friendItem.innerHTML = `
            <img src="${profilePicture}" alt="avatar" class="avatar">
            <div class="friend-info">
                <p class="name">${friend.username}</p>
                <p class="last-message">Click to start chatting...</p>
            </div>
        `;
        return friendItem;
    }

    function scrollFriendChatToBottom() {
        setTimeout(() => {
            document.getElementById('friendChatMessages').scrollTop = document.getElementById('friendChatMessages').scrollHeight + 100;
        }, 50);
    }

    function appendMessage(content, isSent) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
        messageDiv.innerHTML = `<div class="message-bubble"><div class="message-content">${content}</div></div>`;
        chatMessagesEl.appendChild(messageDiv);
        chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    }
    
    function closeChatMobile() {
        mainContainer.classList.remove('chat-active');
        setTimeout(() => {
            document.querySelectorAll('.friend-item').forEach(el => el.classList.remove('active'));
            activeChat.friendId = null;
            activeChat.roomId = null;
        }, 300);
    }

    // --- Event Listeners ---
    sendButton.addEventListener('click', (e) => {
        e.preventDefault(); // Prevents the input from losing focus
        sendMessage();
        messageInput.focus(); // Ensures keyboard stays open on mobile
    });

    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault(); // Prevents default 'Enter' key behavior (like form submission)
            sendMessage();
        }
    });
    
    backToFriendsListBtn.addEventListener('click', closeChatMobile);

    // --- Socket Listeners ---
    socket.on('privateMessage', ({ roomId, senderId, content }) => {
        // Only display if it's for the currently active chat
        if (roomId === activeChat.roomId) {
            const isSent = senderId === userId;
            appendMessage(content, isSent);
        }
        // TODO: Add notification for inactive chats later
    });

    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = 'index.html';
        });
    }
}); 