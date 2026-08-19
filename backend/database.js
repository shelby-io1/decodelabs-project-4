const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'data', 'database.sqlite');
const db = new Database(dbPath);

// Enable Foreign Keys & WAL mode for fast concurrency
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

// Initialize Schema (Clean - NO Auto Seeding)
function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS interns (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      role TEXT NOT NULL,
      department TEXT NOT NULL,
      status TEXT NOT NULL,
      avatar TEXT NOT NULL,
      joinDate TEXT NOT NULL
    );
  `);
}

// -------------------------------------------------------------
// Prepared SQL Statement Operations
// -------------------------------------------------------------

function getAllInterns(search = '', department = '') {
  let query = 'SELECT * FROM interns WHERE 1=1';
  const params = [];

  if (search) {
    query += ' AND (LOWER(name) LIKE ? OR LOWER(role) LIKE ? OR LOWER(id) LIKE ? OR LOWER(email) LIKE ?)';
    const searchPattern = `%${search.toLowerCase()}%`;
    params.push(searchPattern, searchPattern, searchPattern, searchPattern);
  }

  if (department && department !== 'All') {
    query += ' AND LOWER(department) = ?';
    params.push(department.toLowerCase());
  }

  query += ' ORDER BY joinDate DESC';

  const stmt = db.prepare(query);
  return stmt.all(...params);
}

function getInternById(id) {
  const stmt = db.prepare('SELECT * FROM interns WHERE id = ?');
  return stmt.get(id);
}

function getInternByEmail(email) {
  const stmt = db.prepare('SELECT * FROM interns WHERE LOWER(email) = LOWER(?)');
  return stmt.get(email);
}

function createIntern(intern) {
  const stmt = db.prepare(`
    INSERT INTO interns (id, name, email, role, department, status, avatar, joinDate)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  stmt.run(
    intern.id,
    intern.name,
    intern.email,
    intern.role,
    intern.department,
    intern.status,
    intern.avatar,
    intern.joinDate
  );

  return getInternById(intern.id);
}

function updateIntern(id, updates) {
  const stmt = db.prepare(`
    UPDATE interns
    SET name = ?, email = ?, role = ?, department = ?, status = ?, avatar = ?
    WHERE id = ?
  `);

  stmt.run(
    updates.name,
    updates.email,
    updates.role,
    updates.department,
    updates.status,
    updates.avatar,
    id
  );

  return getInternById(id);
}

function deleteIntern(id) {
  const existing = getInternById(id);
  if (!existing) return null;

  const stmt = db.prepare('DELETE FROM interns WHERE id = ?');
  stmt.run(id);
  return existing;
}

function clearAllInterns() {
  const stmt = db.prepare('DELETE FROM interns');
  stmt.run();
  return { message: 'All intern records wiped from SQLite database' };
}

function seedDefaultInterns() {
  const seedStmt = db.prepare(`
    INSERT OR IGNORE INTO interns (id, name, email, role, department, status, avatar, joinDate)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const defaultInterns = [
    ['INT-1001', 'Aarav Sharma', 'aarav.sharma@decodelabs.tech', 'Frontend Engineer', 'Engineering', 'Active', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Aarav', '2026-06-01'],
    ['INT-1002', 'Priya Patel', 'priya.patel@decodelabs.tech', 'Backend Specialist', 'Engineering', 'Active', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Priya', '2026-06-01'],
    ['INT-1003', 'Rohan Gupta', 'rohan.gupta@decodelabs.tech', 'UI/UX Designer', 'Design', 'Active', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Rohan', '2026-06-15'],
    ['INT-1004', 'Ananya Verma', 'ananya.verma@decodelabs.tech', 'Data Analyst', 'Analytics', 'On Leave', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Ananya', '2026-07-01'],
    ['INT-1005', 'Vikram Singh', 'vikram.singh@decodelabs.tech', 'DevOps Intern', 'Engineering', 'Active', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Vikram', '2026-07-10']
  ];

  const transaction = db.transaction((rows) => {
    for (const row of rows) {
      seedStmt.run(...row);
    }
  });

  transaction(defaultInterns);
  console.log('[SQLite Database] Manual seed completed.');
}

function getDatabaseStats() {
  const totalStmt = db.prepare('SELECT COUNT(*) as total FROM interns');
  const activeStmt = db.prepare("SELECT COUNT(*) as active FROM interns WHERE status = 'Active'");
  const deptsStmt = db.prepare('SELECT COUNT(DISTINCT department) as depts FROM interns');

  const total = totalStmt.get().total;
  const active = activeStmt.get().active;
  const depts = deptsStmt.get().depts;

  return {
    totalInterns: total,
    activeInterns: active,
    onLeaveInterns: total - active,
    departmentCount: depts,
    systemStatus: 'Operational (SQLite Database Engine)',
    storageEngine: 'SQLite3 (better-sqlite3)'
  };
}

// Initialize clean schema on module load (NO AUTO SEED)
initDatabase();

module.exports = {
  db,
  getAllInterns,
  getInternById,
  getInternByEmail,
  createIntern,
  updateIntern,
  deleteIntern,
  clearAllInterns,
  seedDefaultInterns,
  getDatabaseStats
};
