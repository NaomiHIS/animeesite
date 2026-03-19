const express = require('express');
const { getDb } = require('../../config/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function sanitize(str) {
  return String(str).replace(/[<>&"']/g, c => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#x27;'
  })[c]);
}

// List anime (with search, filter, pagination)
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const offset = (page - 1) * limit;

    let where = 'WHERE 1=1';
    const params = [];

    if (req.query.search) {
      where += ' AND (title LIKE ? OR title_original LIKE ?)';
      const s = `%${req.query.search}%`;
      params.push(s, s);
    }
    if (req.query.genre) {
      where += ' AND genre LIKE ?';
      params.push(`%${req.query.genre}%`);
    }
    if (req.query.year) {
      where += ' AND year = ?';
      params.push(parseInt(req.query.year));
    }
    if (req.query.status) {
      where += ' AND status = ?';
      params.push(req.query.status);
    }

    const sort = req.query.sort === 'rating' ? 'rating DESC' :
                 req.query.sort === 'year' ? 'year DESC' :
                 req.query.sort === 'views' ? 'views DESC' :
                 'created_at DESC';

    const total = db.prepare(`SELECT COUNT(*) as count FROM anime ${where}`).get(...params).count;
    const items = db.prepare(`SELECT * FROM anime ${where} ORDER BY ${sort} LIMIT ? OFFSET ?`).all(...params, limit, offset);

    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('Anime list error:', err);
    res.status(500).json({ error: 'Failed to load anime' });
  }
});

// Get single anime
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const id = parseInt(req.params.id);
    const anime = db.prepare('SELECT * FROM anime WHERE id = ?').get(id);
    if (!anime) return res.status(404).json({ error: 'Anime not found' });

    // Increment views
    db.prepare('UPDATE anime SET views = views + 1 WHERE id = ?').run(id);

    // Get comments
    const comments = db.prepare(`
      SELECT c.*, u.username, u.avatar FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.anime_id = ? ORDER BY c.created_at DESC
    `).all(id);

    // Check if user has favorited
    let isFavorite = false;
    if (req.session && req.session.userId) {
      const fav = db.prepare('SELECT id FROM favorites WHERE user_id = ? AND anime_id = ?').get(req.session.userId, id);
      isFavorite = !!fav;
    }

    res.json({ anime: { ...anime, views: anime.views + 1 }, comments, isFavorite });
  } catch (err) {
    console.error('Anime detail error:', err);
    res.status(500).json({ error: 'Failed to load anime' });
  }
});

// Add comment
router.post('/:id/comments', requireAuth, (req, res) => {
  try {
    const { text } = req.body;
    if (!text || text.trim().length === 0 || text.length > 1000) {
      return res.status(400).json({ error: 'Comment must be 1-1000 characters' });
    }

    const db = getDb();
    const id = parseInt(req.params.id);
    const anime = db.prepare('SELECT id FROM anime WHERE id = ?').get(id);
    if (!anime) return res.status(404).json({ error: 'Anime not found' });

    db.prepare('INSERT INTO comments (user_id, anime_id, text) VALUES (?, ?, ?)').run(
      req.session.userId, id, sanitize(text.trim())
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Comment error:', err);
    res.status(500).json({ error: 'Failed to add comment' });
  }
});

// Toggle favorite
router.post('/:id/favorite', requireAuth, (req, res) => {
  try {
    const db = getDb();
    const id = parseInt(req.params.id);
    const existing = db.prepare('SELECT id FROM favorites WHERE user_id = ? AND anime_id = ?').get(req.session.userId, id);

    if (existing) {
      db.prepare('DELETE FROM favorites WHERE id = ?').run(existing.id);
      res.json({ favorited: false });
    } else {
      db.prepare('INSERT INTO favorites (user_id, anime_id) VALUES (?, ?)').run(req.session.userId, id);
      res.json({ favorited: true });
    }
  } catch (err) {
    console.error('Favorite error:', err);
    res.status(500).json({ error: 'Failed to toggle favorite' });
  }
});

// Get user favorites
router.get('/user/favorites', requireAuth, (req, res) => {
  try {
    const db = getDb();
    const favorites = db.prepare(`
      SELECT a.* FROM anime a
      JOIN favorites f ON a.id = f.anime_id
      WHERE f.user_id = ? ORDER BY f.created_at DESC
    `).all(req.session.userId);
    res.json({ items: favorites });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load favorites' });
  }
});

module.exports = router;
