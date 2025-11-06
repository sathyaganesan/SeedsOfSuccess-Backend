// require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const knex = require('./db');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// Health
app.get('/health', (_req, res) => res.json({ ok: true }));

// Create volunteer
app.post('/api/volunteers', async (req, res, next) => {
  try {
    const { name, email, role } = req.body;
    if (!name || !email || !role) return res.status(400).json({ error: 'Missing fields' });
    const [v] = await knex('volunteers')
      .insert({ name, email, role })
      .returning(['id', 'name', 'email', 'role', 'created_at']);
    res.status(201).json(v);
  } catch (err) {
    // handle unique email conflict
    if (err.code === '23505') return res.status(409).json({ error: 'Email already exists' });
    next(err);
  }
});

// List volunteers (paginated)
app.get('/api/volunteers', async (req, res, next) => {
  try {
    const take = Math.min(parseInt(req.query.take || '20', 10), 100);
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const offset = (page - 1) * take;

    const [items, [{ count }]] = await Promise.all([
      knex('volunteers').select('id','name','email','role','created_at')
        .orderBy('created_at', 'desc').limit(take).offset(offset),
      knex('volunteers').count('*')
    ]);

    res.json({ items, page, take, total: Number(count) });
  } catch (err) { next(err); }
});

// Create session
app.post('/api/sessions', async (req, res, next) => {
  try {
    const { title, volunteerId, startsAt, endsAt } = req.body;
    if (!title || !volunteerId || !startsAt || !endsAt)
      return res.status(400).json({ error: 'Missing fields' });

    const [s] = await knex('sessions')
      .insert({
        title,
        volunteer_id: volunteerId,
        starts_at: new Date(startsAt),
        ends_at: new Date(endsAt)
      })
      .returning(['id','title','starts_at','ends_at','volunteer_id']);

    res.status(201).json(s);
  } catch (err) { next(err); }
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal Server Error' });
});

// Graceful shutdown
process.on('SIGTERM', async () => { await knex.destroy(); process.exit(0); });
process.on('SIGINT',  async () => { await knex.destroy(); process.exit(0); });

app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));