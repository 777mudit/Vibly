document.addEventListener('DOMContentLoaded', () => {
    // Check auth
    if (!localStorage.getItem('token')) {
        window.location.href = 'login.html';
        return;
    }

    const profileForm = document.getElementById('profileSettingsForm');
    const passwordForm = document.getElementById('passwordSettingsForm');
    const deleteButton = document.getElementById('deleteAccountButton');

    // Load current user info into placeholders
    const usernameInput = document.getElementById('username');
    const emailInput = document.getElementById('email');
    usernameInput.placeholder = localStorage.getItem('username') || 'Enter new username';
    // You would typically fetch the email from a profile endpoint, but we'll use placeholder
    emailInput.placeholder = 'Enter new email';

    const userId = localStorage.getItem('userId');
    if (!userId) {
        window.location.href = 'register.html';
    }

    // Toast notification function
    function showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = `toast show ${type}`;
        setTimeout(() => {
            toast.className = toast.className.replace('show', '');
        }, 3000);
    }

    // Profile settings
    profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = e.target.username.value.trim();
        const email = e.target.email.value.trim();

        if (!username && !email) {
            showToast('Please enter a new username or email.', 'error');
            return;
        }

        try {
            const res = await fetchWithAuth('/api/settings/profile', {
                method: 'POST',
                body: JSON.stringify({ username, email })
            });

            const data = await res.json();
            if (res.ok) {
                showToast(data.message);
                // Update local storage if username changed
                if (data.user && data.user.username) {
                    localStorage.setItem('username', data.user.username);
                    usernameInput.placeholder = data.user.username;
                }
                profileForm.reset();
            } else {
                showToast(data.error || 'Failed to update profile.', 'error');
            }
        } catch (err) {
            showToast('An error occurred.', 'error');
        }
    });

    // Password settings
    passwordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const currentPassword = e.target.currentPassword.value;
        const newPassword = e.target.newPassword.value;
        const confirmPassword = e.target.confirmPassword.value;

        if (newPassword !== confirmPassword) {
            showToast('New passwords do not match.', 'error');
            return;
        }

        try {
            const res = await fetchWithAuth('/api/settings/password', {
                method: 'POST',
                body: JSON.stringify({ currentPassword, newPassword })
            });
            const data = await res.json();
            if (res.ok) {
                showToast(data.message);
                passwordForm.reset();
            } else {
                showToast(data.error || 'Failed to change password.', 'error');
            }
        } catch (err) {
            showToast('An error occurred.', 'error');
        }
    });

    // Delete account
    deleteButton.addEventListener('click', async () => {
        const confirmation = prompt("This action is irreversible. To confirm, please type your current password:");
        
        if (confirmation === null) {
            return; // User cancelled
        }

        if (!confirmation) {
            showToast('Password is required to delete your account.', 'error');
            return;
        }

        try {
            const res = await fetchWithAuth('/api/settings/account', {
                method: 'DELETE',
                body: JSON.stringify({ password: confirmation })
            });
            const data = await res.json();
            if (res.ok) {
                showToast(data.message);
                // Log out and redirect
                localStorage.clear();
                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 2000);
            } else {
                showToast(data.error || 'Failed to delete account.', 'error');
            }
        } catch (err) {
            showToast('An error occurred.', 'error');
        }
    });
}); 