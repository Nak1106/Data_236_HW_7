const mongoose = require('mongoose');

// Basic User schema: stores username, hashed password, and role
const UserSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    password: {
      type: String,
      required: true
    },
    role: {
      type: String,
      enum: ['admin', 'user'],
      default: 'user'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', UserSchema);

