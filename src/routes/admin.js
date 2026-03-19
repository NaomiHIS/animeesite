const express = require('express');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const { getDb } = require('../../config/database');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// File upload config
const storage = multer.diskStorage({
  destination: path.join(__dirname, '../../public/uploads'),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
    if (!allowed.includes(ext)) {
      return cb(new Error('Invalid file type'));
    }
    cb(null, crypto.randomBytes(16).toString('hex') + ext);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }
});

// All admin routes require admin role
router.use(requireAdmin);

// Dashboard stats
router.get('/stats', (req, res) => {
  try {
    const db = getDb();
    const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
    const totalAnime = db.prepare('SELECT COUNT(*) as count FROM anime').get().count;
    const totalComments = db.prepare('SELECT COUNT(*) as count FROM comments').get().count;
    const totalViews = db.prepare('SELECT SUM(views) as total FROM anime').get().total || 0;
    const recentUsers = db.prepare('SELECT id, username, email, role, created_at, is_banned FROM users ORDER BY created_at DESC LIMIT 10').all();
    const topAnime = db.prepare('SELECT id, title, views, rating FROM anime ORDER BY views DESC LIMIT 10').all();

    res.json({ totalUsers, totalAnime, totalComments, totalViews, recentUsers, topAnime });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

// Add anime
router.post('/anime', upload.single('poster'), (req, res) => {
  try {
    const { title, title_original, description, genre, year, episodes, status, video_url } = req.body;

    if (!title) return res.status(400).json({ error: 'Title is required' });

    const db = getDb();
    const poster = req.file ? `/uploads/${req.file.filename}` : '/img/no-poster.png';

    const result = db.prepare(`
      INSERT INTO anime (title, title_original, description, poster, genre, year, episodes, status, video_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(title, title_original || '', description || '', poster, genre || '', parseInt(year) || 0, parseInt(episodes) || 0, status || 'ongoing', video_url || '');

    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    console.error('Add anime error:', err);
    res.status(500).json({ error: 'Failed to add anime' });
  }
});

// Update anime
router.put('/anime/:id', upload.single('poster'), (req, res) => {
  try {
    const { title, title_original, description, genre, year, episodes, status, video_url } = req.body;
    const db = getDb();
    const id = parseInt(req.params.id);

    const existing = db.prepare('SELECT * FROM anime WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Anime not found' });

    const poster = req.file ? `/uploads/${req.file.filename}` : existing.poster;

    db.prepare(`
      UPDATE anime SET title=?, title_original=?, description=?, poster=?, genre=?, year=?, episodes=?, status=?, video_url=?
      WHERE id=?
    `).run(title || existing.title, title_original || '', description || '', poster, genre || '', parseInt(year) || 0, parseInt(episodes) || 0, status || 'ongoing', video_url || '', id);

    res.json({ success: true });
  } catch (err) {
    console.error('Update anime error:', err);
    res.status(500).json({ error: 'Failed to update anime' });
  }
});

// Delete anime
router.delete('/anime/:id', (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM anime WHERE id = ?').run(parseInt(req.params.id));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete anime' });
  }
});

// List users
router.get('/users', (req, res) => {
  try {
    const db = getDb();
    const users = db.prepare('SELECT id, username, email, role, avatar, created_at, is_banned FROM users ORDER BY created_at DESC').all();
    res.json({ users });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load users' });
  }
});

// Ban/unban user
router.post('/users/:id/ban', (req, res) => {
  try {
    const db = getDb();
    const id = parseInt(req.params.id);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'admin') return res.status(400).json({ error: 'Cannot ban admin' });

    db.prepare('UPDATE users SET is_banned = ? WHERE id = ?').run(user.is_banned ? 0 : 1, id);
    res.json({ success: true, is_banned: !user.is_banned });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Delete user
router.delete('/users/:id', (req, res) => {
  try {
    const db = getDb();
    const id = parseInt(req.params.id);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role === 'admin') return res.status(400).json({ error: 'Cannot delete admin' });

    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

module.exports = router;
