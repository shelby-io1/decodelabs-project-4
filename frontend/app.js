/* ==========================================================================
   DecodeLabs Project 4 — Full Stack Application Engine (SQLite & JWT Enabled)
   ========================================================================== */

const API_BASE_URL = 'http://localhost:5000/api';

// DOM Elements
const gridContainer = document.getElementById('interns-grid');
const searchInput = document.getElementById('search-input');
const departmentSelect = document.getElementById('department-select');

// Metrics DOM Elements
const metricTotal = document.getElementById('metric-total-interns');
const metricActive = document.getElementById('metric-active-interns');
const metricDepts = document.getElementById('metric-departments');
const metricLatency = document.getElementById('metric-latency');

// Auth DOM Elements
const authStatusText = document.getElementById('auth-status-text');
const authDot = document.getElementById('auth-dot');
const btnAuthToggle = document.getElementById('btn-auth-toggle');

// Modal DOM Elements
const modalOverlay = document.getElementById('intern-modal');
const modalHeading = document.getElementById('modal-heading');
const internForm = document.getElementById('intern-form');
const btnOpenAddModal = document.getElementById('btn-open-add-modal');
const btnCloseModal = document.getElementById('btn-close-modal');

// Login Modal DOM Elements
const loginModalOverlay = document.getElementById('login-modal');
const loginForm = document.getElementById('login-form');
const btnCloseLoginModal = document.getElementById('btn-close-login-modal');

// Diagnostic Buttons
const btnTestPromiseAll = document.getElementById('btn-test-promise-all');
const btnTest400 = document.getElementById('btn-test-400');
const btnTest401 = document.getElementById('btn-test-401');
const btnTest404 = document.getElementById('btn-test-404');
const btnTest500 = document.getElementById('btn-test-500');
const btnTestLatency = document.getElementById('btn-test-latency');

// Database Control Buttons
const btnClearDb = document.getElementById('btn-clear-db');
const btnResetDb = document.getElementById('btn-reset-db');

// Toast Container
const toastContainer = document.getElementById('toast-container');

// State Management
let allInterns = [];
let jwtToken = sessionStorage.getItem('jwt_token') || null;
let currentUser = JSON.parse(sessionStorage.getItem('jwt_user')) || null;

// ==========================================================================
// 1. Toast Notification Utility (Defensive Feedback)
// ==========================================================================
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  const iconMap = {
    success: '✅',
    error: '❌',
    info: 'ℹ️'
  };
  
  const icon = document.createElement('span');
  icon.textContent = iconMap[type] || 'ℹ️';

  const text = document.createElement('span');
  text.textContent = message;

  toast.appendChild(icon);
  toast.appendChild(text);
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4000);
}

// ==========================================================================
// 2. Authentication State Management
// ==========================================================================
function updateAuthUI() {
  if (jwtToken && currentUser) {
    authStatusText.textContent = `Admin: ${currentUser.email}`;
    authDot.style.backgroundColor = 'var(--accent-emerald)';
    authDot.style.boxShadow = '0 0 10px var(--accent-emerald)';
    btnAuthToggle.textContent = '🚪 Logout';
  } else {
    authStatusText.textContent = 'Guest Mode (Read Only)';
    authDot.style.backgroundColor = 'var(--accent-gold)';
    authDot.style.boxShadow = '0 0 10px var(--accent-gold)';
    btnAuthToggle.textContent = '🔑 Admin Login';
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value.trim();

  const submitBtn = document.getElementById('btn-submit-login');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Authenticating...';

  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Authentication failed.');
    }

    jwtToken = result.token;
    currentUser = result.user;

    sessionStorage.setItem('jwt_token', jwtToken);
    sessionStorage.setItem('jwt_user', JSON.stringify(currentUser));

    showToast(`Welcome back, ${currentUser.name}! (JWT Token Generated)`, 'success');
    updateAuthUI();
    closeLoginModal();
  } catch (error) {
    showToast(`Login Error: ${error.message}`, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Login & Generate Token';
  }
}

function handleAuthToggleClick() {
  if (jwtToken) {
    jwtToken = null;
    currentUser = null;
    sessionStorage.removeItem('jwt_token');
    sessionStorage.removeItem('jwt_user');
    updateAuthUI();
    showToast('Logged out of Admin mode.', 'info');
  } else {
    openLoginModal();
  }
}

function openLoginModal() {
  loginModalOverlay.classList.add('active');
}

function closeLoginModal() {
  loginModalOverlay.classList.remove('active');
}

// ==========================================================================
// 3. Parallel Requests Engine (Promise.all)
// ==========================================================================
async function loadDashboardParallel() {
  const startTime = performance.now();

  try {
    const [internsRes, statsRes] = await Promise.all([
      fetch(`${API_BASE_URL}/interns`),
      fetch(`${API_BASE_URL}/stats`)
    ]);

    if (!internsRes.ok) throw new Error(`Interns HTTP Error: ${internsRes.status}`);
    if (!statsRes.ok) throw new Error(`Stats HTTP Error: ${statsRes.status}`);

    const internsResult = await internsRes.json();
    const statsResult = await statsRes.json();

    const endTime = performance.now();
    const latency = Math.round(endTime - startTime);

    metricTotal.textContent = statsResult.totalInterns;
    metricActive.textContent = statsResult.activeInterns;
    metricDepts.textContent = statsResult.departmentCount;
    metricLatency.textContent = `${latency} ms`;

    allInterns = internsResult.data;
    renderInternGrid(allInterns);

  } catch (error) {
    showToast(`Parallel load failed: ${error.message}`, 'error');
  }
}

// ==========================================================================
// 4. GET /api/interns — Fetch & Render Intern List
// ==========================================================================
async function fetchInterns() {
  gridContainer.replaceChildren();
  const loadingBox = document.createElement('div');
  loadingBox.className = 'empty-state';
  
  const spinner = document.createElement('div');
  spinner.className = 'spinner';
  const label = document.createElement('p');
  label.style.marginTop = '1rem';
  label.textContent = 'Querying Cognitive Vault (SQLite Database)...';

  loadingBox.appendChild(spinner);
  loadingBox.appendChild(label);
  gridContainer.appendChild(loadingBox);

  const startTime = performance.now();

  try {
    const searchVal = searchInput.value.trim();
    const deptVal = departmentSelect.value;

    const queryParams = new URLSearchParams();
    if (searchVal) queryParams.append('search', searchVal);
    if (deptVal && deptVal !== 'All') queryParams.append('department', deptVal);

    const response = await fetch(`${API_BASE_URL}/interns?${queryParams.toString()}`);

    if (!response.ok) {
      throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
    }

    const payload = await response.json();
    const endTime = performance.now();
    metricLatency.textContent = `${Math.round(endTime - startTime)} ms`;

    allInterns = payload.data;
    renderInternGrid(allInterns);

  } catch (err) {
    gridContainer.replaceChildren();
    const errorState = document.createElement('div');
    errorState.className = 'empty-state';
    errorState.style.borderColor = 'rgba(244, 63, 94, 0.4)';
    
    const icon = document.createElement('h3');
    icon.style.color = '#f43f5e';
    icon.textContent = '⚠️ Network or Server Error';

    const msg = document.createElement('p');
    msg.style.marginTop = '0.5rem';
    msg.textContent = err.message;

    errorState.appendChild(icon);
    errorState.appendChild(msg);
    gridContainer.appendChild(errorState);

    showToast(`Fetch failed: ${err.message}`, 'error');
  }
}

// ==========================================================================
// 5. Dynamic XSS-Safe DOM Manipulation
// ==========================================================================
function renderInternGrid(interns) {
  gridContainer.replaceChildren();

  if (!interns || interns.length === 0) {
    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';
    
    const title = document.createElement('h3');
    title.textContent = 'No Intern Records Found';
    
    const sub = document.createElement('p');
    sub.textContent = 'The SQLite database is empty. Click "+ Register New Intern" or "Reset DB to Default".';

    emptyState.appendChild(title);
    emptyState.appendChild(sub);
    gridContainer.appendChild(emptyState);
    return;
  }

  interns.forEach((intern) => {
    const card = document.createElement('div');
    card.className = 'intern-card';

    // Top Section
    const cardTop = document.createElement('div');
    cardTop.className = 'card-top';

    const img = document.createElement('img');
    img.className = 'avatar';
    img.src = intern.avatar;
    img.alt = intern.name;

    const infoGroup = document.createElement('div');
    infoGroup.className = 'intern-info';

    const nameHeader = document.createElement('h3');
    nameHeader.textContent = intern.name;

    const rolePara = document.createElement('p');
    rolePara.textContent = `${intern.role} • ${intern.id}`;

    infoGroup.appendChild(nameHeader);
    infoGroup.appendChild(rolePara);

    cardTop.appendChild(img);
    cardTop.appendChild(infoGroup);

    // Details Section
    const detailsDiv = document.createElement('div');
    detailsDiv.className = 'card-details';

    const deptRow = createDetailRow('Department', intern.department);
    const emailRow = createDetailRow('Email', intern.email);

    const statusRow = document.createElement('div');
    statusRow.className = 'detail-row';
    const statusLabel = document.createElement('span');
    statusLabel.textContent = 'Status';
    const statusBadge = document.createElement('span');
    statusBadge.className = `badge ${intern.status === 'Active' ? 'badge-active' : 'badge-leave'}`;
    statusBadge.textContent = intern.status;

    statusRow.appendChild(statusLabel);
    statusRow.appendChild(statusBadge);

    detailsDiv.appendChild(deptRow);
    detailsDiv.appendChild(emailRow);
    detailsDiv.appendChild(statusRow);

    // Card Actions
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'card-actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn';
    editBtn.textContent = '✏️ Edit';
    editBtn.onclick = () => openEditModal(intern);

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-danger';
    deleteBtn.textContent = '🗑️ Delete';
    deleteBtn.onclick = () => deleteIntern(intern.id, intern.name);

    actionsDiv.appendChild(editBtn);
    actionsDiv.appendChild(deleteBtn);

    card.appendChild(cardTop);
    card.appendChild(detailsDiv);
    card.appendChild(actionsDiv);

    gridContainer.appendChild(card);
  });
}

function createDetailRow(label, value) {
  const row = document.createElement('div');
  row.className = 'detail-row';
  
  const lblSpan = document.createElement('span');
  lblSpan.textContent = label;
  
  const valSpan = document.createElement('span');
  valSpan.style.fontWeight = '600';
  valSpan.style.color = '#f8fafc';
  valSpan.textContent = value;

  row.appendChild(lblSpan);
  row.appendChild(valSpan);
  return row;
}

// ==========================================================================
// 6. POST / PUT — Protected Write Operations with Authorization Header
// ==========================================================================
async function handleFormSubmit(e) {
  e.preventDefault();

  const editId = document.getElementById('intern-edit-id').value;
  const isEditing = Boolean(editId);

  const payload = {
    name: document.getElementById('form-name').value.trim(),
    email: document.getElementById('form-email').value.trim(),
    role: document.getElementById('form-role').value.trim(),
    department: document.getElementById('form-dept').value,
    status: document.getElementById('form-status').value
  };

  const submitBtn = document.getElementById('btn-submit-form');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Processing...';

  try {
    const url = isEditing ? `${API_BASE_URL}/interns/${editId}` : `${API_BASE_URL}/interns`;
    const method = isEditing ? 'PUT' : 'POST';

    const headers = {
      'Content-Type': 'application/json'
    };

    if (jwtToken) {
      headers['Authorization'] = `Bearer ${jwtToken}`;
    }

    const response = await fetch(url, {
      method: method,
      headers: headers,
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (response.status === 401 || response.status === 403) {
      showToast(`🔒 ${result.error}`, 'error');
      openLoginModal();
      return;
    }

    if (!response.ok) {
      throw new Error(result.error || `Server Error ${response.status}`);
    }

    showToast(isEditing ? 'Intern updated in SQLite!' : 'New intern created in SQLite!', 'success');
    closeModal();
    loadDashboardParallel();
  } catch (error) {
    showToast(`Form Error: ${error.message}`, 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Save Record';
  }
}

// ==========================================================================
// 7. DELETE /api/interns/:id — Protected Delete
// ==========================================================================
async function deleteIntern(id, name) {
  if (!confirm(`Are you sure you want to delete intern record for ${name} (${id}) from SQLite?`)) {
    return;
  }

  try {
    const headers = {};
    if (jwtToken) {
      headers['Authorization'] = `Bearer ${jwtToken}`;
    }

    const response = await fetch(`${API_BASE_URL}/interns/${id}`, {
      method: 'DELETE',
      headers: headers
    });

    const result = await response.json();

    if (response.status === 401 || response.status === 403) {
      showToast(`🔒 ${result.error}`, 'error');
      openLoginModal();
      return;
    }

    if (!response.ok) {
      throw new Error(result.error || 'Failed to delete record.');
    }

    showToast(`Deleted ${name} from SQLite database!`, 'success');
    loadDashboardParallel();
  } catch (error) {
    showToast(`Delete failed: ${error.message}`, 'error');
  }
}

// ==========================================================================
// 8. Database Management (Clear DB / Reset DB)
// ==========================================================================
async function handleClearDb() {
  if (!confirm('Warning: Are you sure you want to wipe all intern data from SQLite?')) {
    return;
  }

  try {
    const headers = {};
    if (jwtToken) {
      headers['Authorization'] = `Bearer ${jwtToken}`;
    }

    const response = await fetch(`${API_BASE_URL}/admin/clear-db`, {
      method: 'POST',
      headers: headers
    });

    const result = await response.json();

    if (response.status === 401 || response.status === 403) {
      showToast(`🔒 ${result.error}`, 'error');
      openLoginModal();
      return;
    }

    if (!response.ok) {
      throw new Error(result.error || 'Clear DB failed.');
    }

    showToast('SQLite database wiped clean!', 'info');
    loadDashboardParallel();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleResetDb() {
  try {
    const headers = {};
    if (jwtToken) {
      headers['Authorization'] = `Bearer ${jwtToken}`;
    }

    const response = await fetch(`${API_BASE_URL}/admin/reset-db`, {
      method: 'POST',
      headers: headers
    });

    const result = await response.json();

    if (response.status === 401 || response.status === 403) {
      showToast(`🔒 ${result.error}`, 'error');
      openLoginModal();
      return;
    }

    if (!response.ok) {
      throw new Error(result.error || 'Reset DB failed.');
    }

    showToast('SQLite database reset to default 5 seed records!', 'success');
    loadDashboardParallel();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==========================================================================
// 9. Modal Controls
// ==========================================================================
function openAddModal() {
  document.getElementById('intern-edit-id').value = '';
  internForm.reset();
  modalHeading.textContent = 'Register New Intern';
  modalOverlay.classList.add('active');
}

function openEditModal(intern) {
  document.getElementById('intern-edit-id').value = intern.id;
  document.getElementById('form-name').value = intern.name;
  document.getElementById('form-email').value = intern.email;
  document.getElementById('form-role').value = intern.role;
  document.getElementById('form-dept').value = intern.department;
  document.getElementById('form-status').value = intern.status;
  
  modalHeading.textContent = `Edit Intern (${intern.id})`;
  modalOverlay.classList.add('active');
}

function closeModal() {
  modalOverlay.classList.remove('active');
}

// ==========================================================================
// 10. Diagnostic Test Handlers
// ==========================================================================
async function testErrorEndpoint(code) {
  showToast(`Initiating diagnostic test for HTTP ${code}...`, 'info');
  try {
    const response = await fetch(`${API_BASE_URL}/simulate-error/${code}`);
    const result = await response.json();

    if (!response.ok) {
      throw new Error(`Captured Status ${response.status}: ${result.error}`);
    }

    showToast(`Success Response: ${result.message}`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==========================================================================
// 11. Startup & Event Bindings
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  updateAuthUI();
  loadDashboardParallel();

  // Toolbar events
  searchInput.addEventListener('input', fetchInterns);
  departmentSelect.addEventListener('change', fetchInterns);

  // Auth & Login events
  btnAuthToggle.addEventListener('click', handleAuthToggleClick);
  loginForm.addEventListener('submit', handleLoginSubmit);
  btnCloseLoginModal.addEventListener('click', closeLoginModal);

  // Modal events
  btnOpenAddModal.addEventListener('click', openAddModal);
  btnCloseModal.addEventListener('click', closeModal);
  internForm.addEventListener('submit', handleFormSubmit);

  // Database Management
  btnClearDb.addEventListener('click', handleClearDb);
  btnResetDb.addEventListener('click', handleResetDb);

  // Diagnostic Test Buttons
  btnTestPromiseAll.addEventListener('click', () => {
    showToast('Executing Parallel Fetch (Promise.all)...', 'info');
    loadDashboardParallel();
  });
  btnTest400.addEventListener('click', () => testErrorEndpoint(400));
  btnTest401.addEventListener('click', () => testErrorEndpoint(401));
  btnTest404.addEventListener('click', () => testErrorEndpoint(404));
  btnTest500.addEventListener('click', () => testErrorEndpoint(500));
  btnTestLatency.addEventListener('click', () => testErrorEndpoint(408));
});
