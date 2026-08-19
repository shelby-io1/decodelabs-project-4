const http = require('http');

const BASE_URL = 'http://localhost:5000/api';

async function request(path, method = 'GET', body = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, text: data });
        }
      });
    });

    req.on('error', (err) => reject(err));

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runFullAudit() {
  console.log('===================================================');
  console.log('🔍 FULL SYSTEM & DATABASE AUDIT INITIATED');
  console.log('===================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ [PASS] ${message}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${message}`);
      failed++;
    }
  }

  try {
    // 1. GET /api/stats (Public Stats Endpoint)
    const statsRes = await request('/stats');
    assert(statsRes.status === 200 && statsRes.body.success === true, 'GET /api/stats (SQLite aggregation)');
    assert(statsRes.body.storageEngine.includes('SQLite3'), 'SQLite Storage Engine confirmed');

    // 2. GET /api/interns (Public Read)
    const getRes = await request('/interns');
    assert(getRes.status === 200 && Array.isArray(getRes.body.data), 'GET /api/interns (List interns)');
    const initialCount = getRes.body.count;

    // 3. Search and Filter Query Test
    const searchRes = await request('/interns?search=Aarav');
    assert(searchRes.status === 200 && searchRes.body.data.length >= 1, 'GET /api/interns?search=Aarav');

    const deptRes = await request('/interns?department=Engineering');
    assert(deptRes.status === 200 && deptRes.body.data.length >= 1, 'GET /api/interns?department=Engineering');

    // 4. POST without token (Expect 401 Unauthorized)
    const unauthPost = await request('/interns', 'POST', {
      name: 'Unauthorized User',
      email: 'hacker@test.com',
      role: 'Tester',
      department: 'Engineering'
    });
    assert(unauthPost.status === 401, 'POST /api/interns without JWT (Blocked 401)');

    // 5. POST /api/auth/login (JWT Generation)
    const loginRes = await request('/auth/login', 'POST', {
      email: 'admin@decodelabs.tech',
      password: 'password123'
    });
    assert(loginRes.status === 200 && Boolean(loginRes.body.token), 'POST /api/auth/login (JWT Generated)');
    const jwtToken = loginRes.body.token;

    // 6. POST with valid JWT token (Create Intern)
    const testEmail = `test.audit.${Date.now()}@decodelabs.tech`;
    const newInternRes = await request('/interns', 'POST', {
      name: 'System Audit Intern',
      email: testEmail,
      role: 'QA Specialist',
      department: 'Engineering',
      status: 'Active'
    }, jwtToken);
    assert(newInternRes.status === 201 && newInternRes.body.success === true, 'POST /api/interns with JWT (Created 201)');
    const createdId = newInternRes.body.data.id;

    // 7. GET single intern by ID
    const singleRes = await request(`/interns/${createdId}`);
    assert(singleRes.status === 200 && singleRes.body.data.name === 'System Audit Intern', `GET /api/interns/${createdId}`);

    // 8. PUT with valid JWT token (Update Intern)
    const updateRes = await request(`/interns/${createdId}`, 'PUT', {
      name: 'System Audit Intern (Updated)',
      email: testEmail,
      role: 'Senior QA Specialist',
      department: 'Engineering',
      status: 'Active'
    }, jwtToken);
    assert(updateRes.status === 200 && updateRes.body.data.role === 'Senior QA Specialist', `PUT /api/interns/${createdId} (Updated 200)`);

    // 9. DELETE with valid JWT token (Delete Intern)
    const deleteRes = await request(`/interns/${createdId}`, 'DELETE', null, jwtToken);
    assert(deleteRes.status === 200 && deleteRes.body.success === true, `DELETE /api/interns/${createdId} (Deleted 200)`);

    // 10. Verify DELETED record is gone
    const checkDeletedRes = await request(`/interns/${createdId}`);
    assert(checkDeletedRes.status === 404, `Verify deleted ID ${createdId} returns 404 Not Found`);

    // 11. Test Error Diagnostic endpoints
    const test400 = await request('/simulate-error/400');
    assert(test400.status === 400, 'Diagnostic 400 Bad Request');

    const test401 = await request('/simulate-error/401');
    assert(test401.status === 401, 'Diagnostic 401 Unauthorized');

    const test404 = await request('/simulate-error/404');
    assert(test404.status === 404, 'Diagnostic 404 Not Found');

    const test500 = await request('/simulate-error/500');
    assert(test500.status === 500, 'Diagnostic 500 Internal Server Error');

  } catch (err) {
    console.error('Fatal Error during audit:', err);
    failed++;
  }

  console.log('\n===================================================');
  console.log(`📊 AUDIT COMPLETE: ${passed} PASSED, ${failed} FAILED`);
  console.log('===================================================');
}

runFullAudit();
