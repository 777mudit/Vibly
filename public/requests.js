// public/requests.js
document.addEventListener('DOMContentLoaded', () => {
    if (!localStorage.getItem('token')) {
        window.location.href = 'login.html';
        return;
    }
    loadFriendRequests();
});

async function loadFriendRequests() {
    const friendRequestsList = document.getElementById('friendRequestsList');
    friendRequestsList.innerHTML = '<p>Loading...</p>';

    try {
        const profileRes = await fetchWithAuth('/api/profile');
        const userData = await profileRes.json();

        if (userData.friendRequests && userData.friendRequests.length > 0) {
            friendRequestsList.innerHTML = '';
            for (const fromUserId of userData.friendRequests) {
                // Get username for each requester
                const userRes = await fetchWithAuth(`/api/user/${fromUserId}`);
                const user = await userRes.json();

                const requestItem = document.createElement('div');
                requestItem.className = 'requests-list-item';
                requestItem.innerHTML = `
                    <span>${user.username}</span>
                    <button class="accept-btn" data-userid="${user.userId}">Accept</button>
                `;
                friendRequestsList.appendChild(requestItem);
            }
            
            // Add event listeners to the accept buttons
            document.querySelectorAll('.accept-btn').forEach(button => {
                button.addEventListener('click', handleAcceptRequest);
            });

        } else {
            friendRequestsList.innerHTML = '<p>No pending friend requests.</p>';
        }
    } catch (error) {
        console.error('Error loading friend requests:', error);
        friendRequestsList.innerHTML = '<p>Could not load friend requests.</p>';
    }
}

async function handleAcceptRequest(event) {
    const button = event.target;
    const fromUserId = button.dataset.userid;
    
    button.disabled = true;
    button.textContent = 'Accepting...';

    try {
        const res = await fetchWithAuth('/api/friends/accept', {
            method: 'POST',
            body: JSON.stringify({ fromUserId })
        });
        
        if (res.ok) {
            button.textContent = 'Accepted!';
            // Optionally, remove the item from the list or just leave it as accepted
            button.closest('.requests-list-item').style.opacity = '0.5';
        } else {
            const data = await res.json();
            button.textContent = data.error || 'Error';
        }
    } catch (error) {
        console.error('Error accepting request:', error);
        button.textContent = 'Error';
    }
} 