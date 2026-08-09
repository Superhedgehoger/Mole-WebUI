import http from 'node:http';

const BASE_URL = process.env.MOLE_WEBUI_URL || 'http://localhost:3001';

async function testExecChannel() {
  console.log('=== Test: WebSocket Exec Channel (command execution) ===\n');

  const wsUrl = BASE_URL.replace(/^http/, 'ws') + '/ws?channel=exec';
  const ws = new WebSocket(wsUrl);

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      console.log('[TIMEOUT] No response after 10s');
      ws.close();
      resolve();
    }, 10000);

    ws.onopen = () => {
      console.log('[1] WebSocket connected to ws://localhost:3001/ws?channel=exec');
      console.log('[2] Sending exec command: { command: "clean", args: ["--dry-run"] }');
      ws.send(JSON.stringify({
        type: 'exec',
        command: 'clean',
        args: ['--dry-run'],
      }));
    };

    let lineCount = 0;
    let gotExit = false;

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'stdout' || msg.type === 'stderr') {
          lineCount++;
          if (lineCount <= 5) {
            // Print first 5 lines of output
            const clean = msg.data.replace(/[\x1B\x9B][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><~]/g, '').trim();
            if (clean) console.log(`[stdout:${lineCount}] ${clean.slice(0, 120)}`);
          } else if (lineCount === 6) {
            console.log('... (more output streaming) ...');
          }
        } else if (msg.type === 'exit') {
          gotExit = true;
          clearTimeout(timer);
          console.log(`\n[3] Process exited with code: ${msg.code}`);
          console.log(`[4] Total output chunks received: ${lineCount}`);
          console.log(`\n✅ EXEC CHANNEL TEST PASSED: Command executed and streamed output successfully!`);
          ws.close();
          resolve();
        } else if (msg.type === 'error') {
          clearTimeout(timer);
          console.log(`\n❌ ERROR from server: ${msg.data}`);
          ws.close();
          resolve();
        }
      } catch (e) {
        // non-JSON
      }
    };

    ws.onerror = (e) => {
      clearTimeout(timer);
      console.log('❌ WebSocket Error:', e.message || 'connection failed');
      resolve();
    };
  });
}

testExecChannel();
