const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Note = require('../models/Note');

const JWT_SECRET = 'notenova_supersecret_jwt_key_2026';

// Middleware to verify token securely isolates user notes
const auth = (req, res, next) => {
    const token = req.header('Authorization');
    if (!token) return res.status(401).json({ msg: 'No token, authorization denied' });

    try {
        const decoded = jwt.verify(token.replace('Bearer ', ''), JWT_SECRET);
        req.user = decoded;
        next();
    } catch (e) {
        res.status(400).json({ msg: 'Token is not valid' });
    }
};

// @route GET /api/notes
router.get('/', auth, async (req, res) => {
    try {
        const notes = await Note.find({ userId: req.user.id }).sort({ updatedAt: -1 });
        res.json(notes);
    } catch (e) {
        res.status(500).json({ msg: 'Server Error fetching notes' });
    }
});

// @route POST /api/notes
router.post('/', auth, async (req, res) => {
    try {
        const { title, description, tagId, color, reminderDate, isPinned, createdAt, updatedAt } = req.body;
        const newNote = new Note({
            title, description, tagId, color, reminderDate, isPinned, createdAt, updatedAt, userId: req.user.id
        });
        const savedNote = await newNote.save();
        res.json(savedNote);
    } catch (e) {
        res.status(500).json({ msg: 'Server Error creating note' });
    }
});

// @route PUT /api/notes/:id
router.put('/:id', auth, async (req, res) => {
    try {
        const { title, description, tagId, color, reminderDate, isPinned, updatedAt } = req.body;
        const note = await Note.findById(req.params.id);

        if (!note) return res.status(404).json({ msg: 'Note not found' });

        // Ensure user owns note
        if (note.userId.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        note.title = title || note.title;
        note.description = description || note.description;
        note.tagId = tagId || note.tagId;
        note.color = color || note.color;
        note.reminderDate = reminderDate;
        note.isPinned = isPinned !== undefined ? isPinned : note.isPinned;
        note.updatedAt = updatedAt || Date.now();

        const savedNote = await note.save();
        res.json(savedNote);
    } catch (e) {
        res.status(500).json({ msg: 'Server Error updating note' });
    }
});

// @route DELETE /api/notes/:id
router.delete('/:id', auth, async (req, res) => {
    try {
        const note = await Note.findById(req.params.id);

        if (!note) return res.status(404).json({ msg: 'Note not found' });

        if (note.userId.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        await note.deleteOne();
        res.json({ msg: 'Note removed' });
    } catch (e) {
        res.status(500).json({ msg: 'Server Error deleting note' });
    }
});

module.exports = router;
