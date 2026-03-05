let isRedirectingForAuth = false;

function handleUnauthorized() {
    if (isRedirectingForAuth) return; // Prevent multiple alerts/redirects
    isRedirectingForAuth = true;

    // Clear user session data
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('username');
    
    // Redirect to login page
    alert('Your session has expired. Please log in again.');
    window.location.href = 'login.html';
}

/**
 * A wrapper for the fetch API that automatically adds the JWT token
 * to the headers and handles authentication errors.
 * @param {string} url The URL to fetch.
 * @param {object} options The options for the fetch request.
 * @returns {Promise<Response>} A promise that resolves to the fetch Response.
 */
async function fetchWithAuth(url, options = {}) {
    const token = localStorage.getItem('token');

    // Prepare headers
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers,
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    // Make the request
    const response = await fetch(url, {
        ...options,
        headers,
    });

    // Check for auth errors
    if (response.status === 401 || response.status === 403) {
        handleUnauthorized();
        // Return a promise that never resolves to prevent further processing
        // in the calling function.
        return new Promise(() => {}); 
    }

    return response;
} 