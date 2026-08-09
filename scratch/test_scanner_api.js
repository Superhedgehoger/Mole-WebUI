const BASE_URL = process.env.MOLE_WEBUI_URL || 'http://localhost:3001';

async function run() {
  const startResponse = await fetch(`${BASE_URL}/api/scan/clean`, { method: 'POST' });
  let job = await startResponse.json();
  console.log('Started scan job:', job.id);

  while (job.status === 'running') {
    await new Promise(resolve => setTimeout(resolve, 1000));
    const statusResponse = await fetch(`${BASE_URL}/api/scan/clean/${encodeURIComponent(job.id)}`);
    job = await statusResponse.json();
    console.log(job.message || job.status);
  }

  if (job.status !== 'completed') throw new Error(job.error || 'Scan failed');
  const data = job.result;
  console.log('Categories count:', data.categories?.length);
  console.log('Total recoverable size:', (data.totalSize / 1024 / 1024 / 1024).toFixed(2), 'GB');
  console.log('Sample category:', data.categories?.[0]?.name, '-> items:', data.categories?.[0]?.items?.length);
}

run().catch(error => {
  console.error('Scanner test failed:', error.message);
  process.exitCode = 1;
});
