const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const noteRoutes = require('./routes/notes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware (VERY IMPORTANT)
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(__dirname));

// Register API Routes
app.use('/api/auth', authRoutes);
app.use('/api/notes', noteRoutes);

// MongoDB Connection
mongoose.connect('mongodb+srv://notenova:234567810@notenova-cluster.enydzon.mongodb.net/?appName=notenova-cluster/notenova')
    .then(() => {
        console.log('MongoDB Connected Successfully');
        // Start server ONLY after DB connects
        app.listen(PORT, () => console.log(`Server explicitly running on port ${PORT}`));
    })
    .catch(err => {
        console.error('MongoDB connection error. Server not started.', err.message);
        process.exit(1); // Prevent server crash/hanging
    });
