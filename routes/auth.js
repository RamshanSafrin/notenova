const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = 'notenova_supersecret_jwt_key_2026';

// @route POST /api/auth/register
router.post('/register', async (req, res) => {
    try {
        console.log("---- DEBUG: Incoming Registration Data ----");
        console.log(req.body);

        const { username, email, password } = req.body;

        // Validate inputs
        if (!username || !email || !password) {
            return res.status(400).json({ success: false, message: 'Please enter all fields' });
        }

        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ success: false, message: 'User already exists' });
        }

        // Create new user
        const newUser = new User({ username, email, password });

        // Hash password
        const salt = await bcrypt.genSalt(10);
        newUser.password = await bcrypt.hash(password, salt);

        // Save user
        const savedUser = await newUser.save();

        // Generate token
        const token = jwt.sign({ id: savedUser._id }, JWT_SECRET, { expiresIn: '7d' });

        // Return proper JSON response
        res.json({
            success: true,
            message: 'User registered successfully',
            token,
            user: { id: savedUser._id, username: savedUser.username, email: savedUser.email }
        });

    } catch (e) {
        console.error("Register Error:", e);
        res.status(500).json({ success: false, message: 'Server error during registration' });
    }
});

// @route POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Check empty fields
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Please enter all fields' });
        }

        // Check email exists
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ success: false, message: 'Invalid email or password' });
        }

        // Compare password using bcrypt
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'Invalid email or password' });
        }

        // Generate token
        const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: '7d' });

        // Return success response
        res.json({
            success: true,
            message: 'User logged in successfully',
            token,
            user: { id: user._id, username: user.username, email: user.email }
        });
    } catch (e) {
        console.error("Login Error:", e);
        res.status(500).json({ success: false, message: 'Server error during login' });
    }
});

module.exports = router;
