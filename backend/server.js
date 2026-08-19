const express = require('express');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');

// Import SQLite Database Module
const dbModule = require('./database');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = 'decodelabs_project4_secret_key_2026';

// Middleware
app.use(cors());
app.use(express.json());

// Serve frontend static assets if accessed directly
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// -------------------------------------------------------------
// JWT Middleware (Stateless Authorization Layer)
// -------------------------------------------------------------
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'HTTP 401 Unauthorized: Missing Bearer Token. Please log in as Admin.',
    });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({
        success: false,
        error: 'HTTP 403 Forbidden: Invalid or Expired Token.',
      });
    }
    req.user = user;
    next();
  });
}

// -------------------------------------------------------------
// Authentication Endpoints
// -------------------------------------------------------------
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      error: 'Missing email or password.',
    });
  }

  // Demo Admin Credentials
  if (email.toLowerCase() === 'admin@decodelabs.tech' && password === 'password123') {
    const token = jwt.sign(
      { email: 'admin@decodelabs.tech', role: 'Admin' },
      JWT_SECRET,
      { expiresIn: '2h' }
    );

    return res.json({
      success: true,
      message: 'Authentication successful',
      token,
      user: {
        email: 'admin@decodelabs.tech',
        role: 'Admin',
        name: 'System Admin',
      },
    });
  }

  return res.status(401).json({
    success: false,
    error: 'Invalid credentials. Hint: admin@decodelabs.tech / password123',
  });
});

// -------------------------------------------------------------
// Database Utility Endpoint (Clear / Reset Dummy Data)
// -------------------------------------------------------------
app.post('/api/admin/clear-db', authenticateToken, (req, res) => {
  dbModule.clearAllInterns();
  res.json({
    success: true,
    message: 'SQLite database cleared of all records successfully.',
  });
});

app.post('/api/admin/reset-db', authenticateToken, (req, res) => {
  dbModule.clearAllInterns();
  dbModule.seedDefaultInterns();
  res.json({
    success: true,
    message: 'SQLite database reset to initial default state successfully.',
  });
});

// -------------------------------------------------------------
// RESTful Endpoints (SQLite Powered)
// -------------------------------------------------------------

// 1. GET /api/interns — List all interns with search & filter (Public)
app.get('/api/interns', (req, res) => {
  const { search, department } = req.query;
  const interns = dbModule.getAllInterns(search, department);

  res.json({
    success: true,
    count: interns.length,
    timestamp: new Date().toISOString(),
    data: interns,
  });
});

// 2. GET /api/stats — System analytics via SQL aggregations (Public)
app.get('/api/stats', (req, res) => {
  const stats = dbModule.getDatabaseStats();

  res.json({
    success: true,
    ...stats,
    uptimeSeconds: Math.floor(process.uptime()),
    serverTime: new Date().toISOString(),
  });
});

// 3. GET /api/interns/:id — Get single intern by ID (Public)
app.get('/api/interns/:id', (req, res) => {
  const intern = dbModule.getInternById(req.params.id);

  if (!intern) {
    return res.status(404).json({
      success: false,
      error: `Intern with ID ${req.params.id} not found`,
    });
  }

  res.json({
    success: true,
    data: intern,
  });
});

// 4. POST /api/interns — Create new intern (Protected by JWT)
app.post('/api/interns', authenticateToken, (req, res) => {
  const { name, email, role, department, status } = req.body;

  if (!name || !email || !role || !department) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: name, email, role, and department.',
    });
  }

  const existing = dbModule.getInternByEmail(email);
  if (existing) {
    return res.status(422).json({
      success: false,
      error: `An intern with email ${email} already exists.`,
    });
  }

  const newId = `INT-${Math.floor(1000 + Math.random() * 9000)}`;
  const newInternData = {
    id: newId,
    name,
    email,
    role,
    department,
    status: status || 'Active',
    avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
    joinDate: new Date().toISOString().split('T')[0],
  };

  const createdIntern = dbModule.createIntern(newInternData);

  res.status(201).json({
    success: true,
    message: 'Intern registered successfully in SQLite database',
    data: createdIntern,
  });
});

// 5. PUT /api/interns/:id — Update intern (Protected by JWT)
app.put('/api/interns/:id', authenticateToken, (req, res) => {
  const existing = dbModule.getInternById(req.params.id);
  if (!existing) {
    return res.status(404).json({
      success: false,
      error: `Intern with ID ${req.params.id} not found`,
    });
  }

  const { name, email, role, department, status } = req.body;

  if (!name || !email || !role || !department) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields for PUT update.',
    });
  }

  const updated = dbModule.updateIntern(req.params.id, {
    name,
    email,
    role,
    department,
    status: status || existing.status,
    avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
  });

  res.json({
    success: true,
    message: `Intern ${req.params.id} updated successfully in SQLite`,
    data: updated,
  });
});

// 6. DELETE /api/interns/:id — Remove intern (Protected by JWT)
app.delete('/api/interns/:id', authenticateToken, (req, res) => {
  const deleted = dbModule.deleteIntern(req.params.id);

  if (!deleted) {
    return res.status(404).json({
      success: false,
      error: `Intern with ID ${req.params.id} not found`,
    });
  }

  res.json({
    success: true,
    message: `Intern ${deleted.name} (${deleted.id}) deleted from SQLite database`,
    data: deleted,
  });
});

// 7. GET /api/simulate-error/:status — Error diagnostic endpoint
app.get('/api/simulate-error/:code', (req, res) => {
  const code = parseInt(req.params.code, 10);

  if (code === 400) {
    return res.status(400).json({
      success: false,
      error: 'Simulated 400 Bad Request: Invalid payload structure.',
    });
  }

  if (code === 401) {
    return res.status(401).json({
      success: false,
      error: 'Simulated 401 Unauthorized: Authorization Bearer Token required.',
    });
  }

  if (code === 404) {
    return res.status(404).json({
      success: false,
      error: 'Simulated 404 Not Found: API resource missing.',
    });
  }

  if (code === 500) {
    return res.status(500).json({
      success: false,
      error: 'Simulated 500 Internal Server Error: Database failure.',
    });
  }

  if (code === 408) {
    return setTimeout(() => {
      res.json({
        success: true,
        message: 'Delayed response resolved after 3 seconds.',
      });
    }, 3000);
  }

  res.json({
    success: true,
    message: `Standard test response for code ${code}`,
  });
});

// Start Server
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 DecodeLabs Project 4 Server (SQLite DB Engine)!`);
  console.log(`🗄️ Database: SQLite3 (backend/data/database.sqlite)`);
  console.log(`📡 API Base: http://localhost:${PORT}/api/interns`);
  console.log(`====================================================`);
});
