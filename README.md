# HW7 - JWT Authentication & Authorization

This project implements JWT-based authentication and authorization with Express.js and MongoDB.

## Project Structure

```
├── .env                    # Environment variables
├── package.json            # Dependencies and scripts
├── server.js              # Express app (exports app, no listen)
├── index.js               # Server entry point (starts app.listen)
├── models/
│   └── User.js            # User model (Mongoose schema)
├── middleware/
│   └── auth.js            # JWT verification middleware
├── routes/
│   └── authRoutes.js      # Authentication routes
├── test/
│   └── auth.test.js       # Test suite
└── bikepass/              # Part 2: ReAct + MRKL mini-app
```

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Variables

Create a `.env` file in the root directory (already created):

```
JWT_SECRET=dev_local_secret_please_change
TOKEN_EXPIRY=1h
MONGODB_URI=mongodb://127.0.0.1:27017/hw7_auth
```

### 3. Start MongoDB

Make sure MongoDB is running locally:

```bash
# Windows (if MongoDB is installed as a service)
net start MongoDB

# Or start MongoDB manually
mongod
```

### 4. Run the Server

```bash
# Development mode (with nodemon)
npm run dev

# Production mode
npm start
```

The server will run on `http://localhost:3000`

## API Endpoints

### POST /api/auth/register
Register a new user.

**Request Body:**
```json
{
  "username": "testuser",
  "password": "password123",
  "role": "user"
}
```

### POST /api/auth/login
Login and receive a JWT token.

**Request Body:**
```json
{
  "username": "testuser",
  "password": "password123"
}
```

**Response:**
```json
{
  "message": "Login successful.",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": "1h"
}
```

### GET /api/auth/protected/admin-data
Protected route - requires admin role.

**Headers:**
```
Authorization: Bearer <your-jwt-token>
```

### GET /api/auth/protected/user-status
Protected route - requires user or admin role.

**Headers:**
```
Authorization: Bearer <your-jwt-token>
```

## Running Tests

```bash
npm test
```

The test suite includes:
- Login/token generation tests
- Protected route authorization tests
- Token validation tests

## Part 2: BikePass Application

The `bikepass/` directory contains a ReAct agent application for bike-share pass optimization.

### Setup BikePass

```bash
cd bikepass
npm install
npm run dev
```

The BikePass app will run on `http://localhost:5173`

