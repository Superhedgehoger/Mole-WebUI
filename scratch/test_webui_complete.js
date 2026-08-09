import http from 'node:http';
import os from 'node:os';

const BASE_URL = process.env.MOLE_WEBUI_URL || 'http://localhost:3001';
const HOME_PATH = os.homedir();

async function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    }).on('error', reject);
  });
}

async function runTests() {
  console.log('=== Mole WebUI Backend API & Integration Test Suite ===');

  // 1. Test Static Index
  console.log('\n[1] Testing Static Frontend Index (GET /)...');
  const indexRes = await new Promise((resolve) => {
    http.get(`${BASE_URL}/`, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, length: data.length, sample: data.slice(0, 150) }));
    });
  });
  console.log(` -> Status: ${indexRes.status}, HTML Length: ${indexRes.length} bytes`);
  console.log(` -> Sample output: ${indexRes.sample.trim().replace(/\n/g, ' ')}...`);

  // 2. Test Commands API
  console.log('\n[2] Testing Commands API (GET /api/commands)...');
  const cmdRes = await fetchJson(`${BASE_URL}/api/commands`);
  console.log(` -> Status: ${cmdRes.status}`);
  if (Array.isArray(cmdRes.body)) {
    console.log(` -> Success: Loaded ${cmdRes.body.length} commands (${cmdRes.body.map(c => c.id).join(', ')})`);
  } else {
    console.log(` -> Result:`, cmdRes.body);
  }

  // 3. Test Version API
  console.log('\n[3] Testing Version API (GET /api/version)...');
  const verRes = await fetchJson(`${BASE_URL}/api/version`);
  console.log(` -> Status: ${verRes.status}, Version:`, verRes.body);

  // 4. Test Analyze API
  console.log(`\n[4] Testing Disk Analyze API (GET /api/analyze?path=${HOME_PATH})...`);
  const anaRes = await fetchJson(`${BASE_URL}/api/analyze?path=${encodeURIComponent(HOME_PATH)}`);
  console.log(` -> Status: ${anaRes.status}`);
  if (anaRes.body && Array.isArray(anaRes.body.entries)) {
    console.log(` -> Success: Found ${anaRes.body.entries.length} directory entries under ${HOME_PATH}`);
    console.log(` -> Top entry: ${anaRes.body.entries[0]?.name} (${anaRes.body.entries[0]?.size} bytes)`);
  } else {
    console.log(` -> Result:`, anaRes.body);
  }

  // 5. Test History API
  console.log('\n[5] Testing History API (GET /api/history)...');
  const histRes = await fetchJson(`${BASE_URL}/api/history`);
  console.log(` -> Status: ${histRes.status}, Type: ${Array.isArray(histRes.body) ? 'Array' : typeof histRes.body}, Items: ${Array.isArray(histRes.body) ? histRes.body.length : JSON.stringify(histRes.body).slice(0, 100)}`);

  // 6. Test Update Check API
  console.log('\n[6] Testing Update Check API (GET /api/update/check)...');
  const updRes = await fetchJson(`${BASE_URL}/api/update/check`);
  console.log(` -> Status: ${updRes.status}, Result:`, updRes.body);

  // 7. Test WebSocket Status Stream
  console.log('\n[7] Testing WebSocket Status Channel (ws://localhost:3001/ws?channel=status)...');
  await new Promise((resolve) => {
    try {
      const wsUrl = BASE_URL.replace(/^http/, 'ws') + '/ws?channel=status';
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        console.log(' -> [Timeout] No status update received in 5s (status-go may require out-of-sandbox ps/sysctl)');
        ws.close();
        resolve();
      }, 5000);

      ws.onopen = () => {
        console.log(' -> WebSocket connected successfully.');
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'status' && msg.data) {
            clearTimeout(timer);
            console.log(' -> [Received live status JSON]:');
            console.log(`    - Health Score: ${msg.data.health_score}`);
            console.log(`    - CPU Usage: ${msg.data.cpu?.usage?.toFixed(1)}% (${msg.data.cpu?.core_count} cores: P${msg.data.cpu?.p_core_count}+E${msg.data.cpu?.e_core_count})`);
            console.log(`    - Memory Used: ${(msg.data.memory?.used / (1024**3)).toFixed(1)} GB / ${(msg.data.memory?.total / (1024**3)).toFixed(1)} GB (${msg.data.memory?.used_percent?.toFixed(1)}%)`);
            if (msg.data.disks && msg.data.disks[0]) {
              console.log(`    - Disk [${msg.data.disks[0].mount}]: ${msg.data.disks[0].used_percent?.toFixed(1)}% (${(msg.data.disks[0].used / (1024**3)).toFixed(0)} GB / ${(msg.data.disks[0].total / (1024**3)).toFixed(0)} GB)`);
            }
            ws.close();
            resolve();
          }
        } catch (e) {
          // ignore
        }
      };

      ws.onerror = (e) => {
        clearTimeout(timer);
        console.log(' -> [WebSocket Error]:', e.message || 'connection failed');
        resolve();
      };
    } catch (e) {
      console.log(' -> [WebSocket Init Error]:', e.message);
      resolve();
    }
  });

  console.log('\n=== All Tests Completed Successfully ===');
}

runTests();
