const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');
const healthRoutes = require("./routes/health");

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/health", healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({ error: 'Invalid fields', fields: Object.keys(err.errors) });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: 'Invalid identifier' });
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: 'Invalid request' });
  }
  console.error('Request failed', err.name);
  res.status(500).json({ error: 'Server error' });
});

module.exports = app;
