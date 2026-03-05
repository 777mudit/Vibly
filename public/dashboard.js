// public/dashboard.js

const socket = io();

// Check authentication
const token = localStorage.getItem('token');
const userId = localStorage.getItem('userId');
const username = localStorage.getItem('username');

if (!token || !userId) {
    window.location.href = 'register.html';
} else {
    socket.emit('registerUserId', userId);
}

// Update profile information
async function loadProfileInfo() {
    try {
        const response = await fetchWithAuth('/api/profile');
        const data = await response.json();
        document.getElementById('profileUsername').textContent = data.username;
        document.getElementById('profileUserHandle').textContent = `@${data.username.toLowerCase().replace(/\s+/g, '')}`;
        const profileImg = document.querySelector('.profile-card .profile-avatar');
        if (profileImg && data.profilePicture) {
            profileImg.src = data.profilePicture;
        }
    } catch (error) {
        console.error('Error loading profile info:', error);
    }
}
loadProfileInfo();

// UI Elements
const notificationButton = document.getElementById('notificationButton');
const notificationDropdown = document.getElementById('notificationDropdown');
const notificationBackdrop = document.getElementById('notificationBackdrop');
const notificationBadge = document.querySelector('.notification-badge');
const notificationList = document.getElementById('notificationList');

// Logout handler
document.getElementById('logoutButton').addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('username');
    window.location.href = 'login.html';
});

// --- Notification Logic ---
notificationButton.addEventListener('click', (e) => {
    e.stopPropagation();
    const isVisible = notificationDropdown.classList.toggle('show');
    
    // Show backdrop on mobile if the dropdown is visible
    if (window.innerWidth <= 768) {
        notificationBackdrop.classList.toggle('show', isVisible);
    }

    // Reset badge when opening
    if (isVisible) {
        notificationBadge.textContent = '0';
        notificationBadge.style.display = 'none';
    }
});

// Function to close the dropdown and backdrop
const closeDropdown = () => {
    notificationDropdown.classList.remove('show');
    if (window.innerWidth <= 768) {
        notificationBackdrop.classList.remove('show');
    }
};

// Hide dropdown if clicked outside
window.addEventListener('click', (e) => {
    if (!notificationButton.contains(e.target) && !notificationDropdown.contains(e.target)) {
        closeDropdown();
    }
});

// Also close on backdrop click
notificationBackdrop.addEventListener('click', closeDropdown);

socket.on('privateMessageNotification', (data) => {
    // 1. Update badge
    const currentCount = parseInt(notificationBadge.textContent) || 0;
    notificationBadge.textContent = currentCount + 1;
    notificationBadge.style.display = 'block';

    // 2. Add notification to dropdown
    const noNotificationsLi = notificationList.querySelector('.no-notifications');
    if (noNotificationsLi) {
        noNotificationsLi.remove();
    }

    const li = document.createElement('li');
    li.innerHTML = `
        <img src="https://static.vecteezy.com/system/resources/thumbnails/005/544/708/small_2x/profile-icon-design-free-vector.jpg" alt="${data.senderUsername}" class="profile-avatar-small">
        <div class="notification-content">
            <strong>${data.senderUsername}</strong>
            <p>${data.message}</p>
        </div>
    `;
    li.addEventListener('click', () => {
        // Navigate to the correct friend chat
        window.location.href = `friends.html?chat=${data.roomId}`;
    });
    
    notificationList.prepend(li);
});

// --- Real-time Online Count ---
const onlineCountEl = document.querySelector('.online-users span');
socket.on('updateOnlineCount', (count) => {
    onlineCountEl.textContent = `${count} online`;
});

// Format timestamp
function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    
    // Less than a minute
    if (diff < 60000) {
        return 'just now';
    }
    // Less than an hour
    if (diff < 3600000) {
        const minutes = Math.floor(diff / 60000);
        return `${minutes}m ago`;
    }
    // Less than a day
    if (diff < 86400000) {
        const hours = Math.floor(diff / 3600000);
        return `${hours}h ago`;
    }
    // Otherwise show date
    return date.toLocaleDateString();
}

// Fetch and display recent chats
async function loadRecentChats() {
    try {
        const response = await fetchWithAuth('/api/recent-chats');
        const data = await response.json();
        
        const recentChatsList = document.querySelector('.recent-chats-list');
        recentChatsList.innerHTML = ''; // Clear existing chats
        
        if (data.recentChats.length === 0) {
            recentChatsList.innerHTML = '<li class="no-chats">No recent chats</li>';
            return;
        }

        data.recentChats.forEach(async chat => {
            let profilePicture = '/images/default-profile.png';
            try {
                const userRes = await fetchWithAuth(`/api/user/${chat.partnerId}`);
                const userData = await userRes.json();
                if (userData.profilePicture) {
                    profilePicture = userData.profilePicture;
                }
            } catch (e) {}
            const li = document.createElement('li');
            li.innerHTML = `
                <img src="${profilePicture}" alt="${chat.partnerName}">
                <div class="chat-info">
                    <h3>${chat.partnerName}</h3>
                    <p>${chat.lastMessage}</p>
                </div>
                <span class="chat-time">${formatTimestamp(chat.timestamp)}</span>
            `;
            
            // Add click handler to navigate to appropriate chat
            li.addEventListener('click', () => {
                if (chat.chatType === 'friend') {
                    window.location.href = `friends.html?chat=${chat.roomId}`;
                } else {
                    // For random chats, only navigate if the chat is still active
                    if (chat.roomId) {
                        window.location.href = `omegle.html?room=${chat.roomId}`;
                    }
                }
            });
            
            recentChatsList.appendChild(li);
        });
    } catch (error) {
        console.error('Error loading recent chats:', error);
    }
}

// Load friend count
async function loadFriendCount() {
    try {
        const response = await fetchWithAuth('/api/friends/list');
        const data = await response.json();
        document.getElementById('friendCount').textContent = data.friends.length;
    } catch (error) {
        console.error('Error loading friend count:', error);
    }
}

// Load friend request count
async function loadFriendRequestCount() {
    try {
        const response = await fetchWithAuth('/api/profile');
        const data = await response.json();
        const requestCount = data.friendRequests.length;
        const badge = document.getElementById('friendRequestCount');
        badge.textContent = requestCount;
        badge.style.display = requestCount > 0 ? 'inline' : 'none';
    } catch (error) {
        console.error('Error loading friend requests:', error);
    }
}

// Load chat count
async function loadChatCount() {
    try {
        const response = await fetchWithAuth('/api/recent-chats');
        const data = await response.json();
        document.getElementById('chatCount').textContent = data.recentChats.length;
    } catch (error) {
        console.error('Error loading chat count:', error);
    }
}

// Initial load
loadRecentChats();
loadFriendCount();
loadFriendRequestCount();
loadChatCount();

// Refresh data periodically
setInterval(loadRecentChats, 30_000); // Every 30 seconds
setInterval(loadFriendRequestCount, 60_000); // Every minute
setInterval(loadChatCount, 30_000); // Every 30 seconds