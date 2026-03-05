# Anonymous Chat Application

A real-time anonymous chat application inspired by Omegle, built with Node.js, Express, Socket.IO, and MongoDB.

## Features

- Real-time one-on-one anonymous chat 
- Anonymous usernames generated automatically
- Waiting queue and private rooms for matching strangers
- Skip button to find a new chat partner
- Message persistence in MongoDB
- Last 50 messages loaded on connection
- User authentication (registration & login with JWT)
- Friend system:
  - Send and accept friend requests
  - Friends list management
  - Private chat with friends 
  - Persistent chat history with friends
- Modern, responsive UI 
- See stranger's username in Omegle chat
- Secure, token-based authentication

## Prerequisites

- Node.js (v14 or higher)
- MongoDB (MongoDB Atlas account)

## Setup

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the root directory with the following content:
   ```
   MONGODB_URI=mongodb://localhost:27017/anonymous-chat
   PORT=3000
   ```
   Note: If you're using MongoDB Atlas, replace the MONGODB_URI with your connection string.

## Running the Application

1. Start MongoDB (if running locally)
2. Start the application:
   ```bash
   npm start
   ```
   For development with auto-reload:
   ```bash
   npm run dev
   ```
3. Open your browser and navigate to `http://localhost:3000`

## Project Structure

- `server.js` - Main server file with Express, Socket.IO, authentication, and chat logic
- `models/` - Mongoose schemas for MongoDB:
  - `User.js` - User accounts, friends, and friend requests
  - `OmegleRoom.js` - Anonymous chat room logic
  - `OmegleMessage.js` - Anonymous chat messages
  - `RecentChat.js` - Recent chat history between friends
- `public/` - Frontend files
  - `index.html` - Main landing page
  - `login.html`, `register.html` - Authentication pages
  - `omegle.html` - Omegle-style chat UI
  - `friends.html` - Friend list and requests UI
  - `requests.html` - Friend requests management
  - `settings.html` - User settings
  - `app.js`, `omegle.js`, `friends-app.js`, `requests.js`, `settings.js` - Frontend logic
  - `styles.css`, `auth.css`, `chat.css`, `dashboard.css`, `friends-chat.css`, `login.css`, `register.css`, `settings.css` - CSS styles
  - `images/` - Static assets

## Technologies Used

- Backend:
  - Node.js
  - Express
  - Socket.IO
  - MongoDB with Mongoose
  - JWT for authentication
- Frontend:
  - HTML5
  - CSS3
  - Vanilla JavaScript

## Notes

- The app supports both anonymous and authenticated users.
- Friend system and private chat require authentication.
- Omegle-style chat is available to all users.
- All chat histories are stored securely in MongoDB. 