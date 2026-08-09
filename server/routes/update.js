import { Router } from 'express'
import { spawn, execSync } from 'child_process'
import { MOLE_BIN, MOLE_DIR } from '../index.js'
import { existsSync } from 'fs'
import { resolve } from 'path'

const router = Router()

// GET /api/update/check
router.get('/check', (_req, res) => {
  try {
    const localCommit = execSync('git rev-parse --short HEAD', { cwd: MOLE_DIR, encoding: 'utf8' }).trim()
    const lastCommitMsg = execSync('git log -1 --pretty=%B', { cwd: MOLE_DIR, encoding: 'utf8' }).trim().split('\n')[0]
    
    // Check if origin/main has updates (fetch first, with 3s timeout)
    try {
      execSync('git fetch origin main --quiet', { cwd: MOLE_DIR, timeout: 4000 })
    } catch {
      // offline or timeout, continue with local tracking info
    }

    const behindCount = execSync('git rev-list --count HEAD..origin/main 2>/dev/null || echo 0', { cwd: MOLE_DIR, encoding: 'utf8' }).trim()
    
    // Get version from mo --version
    const versionOutput = execSync(`"${MOLE_BIN}" --version 2>/dev/null || echo "1.46.0"`, { cwd: MOLE_DIR, encoding: 'utf8' }).trim()
    const versionMatch = versionOutput.match(/Mole version ([^\s\n]+)/i)
    const version = versionMatch ? versionMatch[1] : '1.46.0'

    res.json({
      version,
      commit: localCommit,
      commitMsg: lastCommitMsg,
      hasUpdate: parseInt(behindCount, 10) > 0,
      behindCount: parseInt(behindCount, 10)
    })
  } catch (e) {
    res.status(500).json({ error: 'Failed to check update status', details: e.message })
  }
})

// POST /api/update/pull
router.post('/pull', async (_req, res) => {
  try {
    const pullOutput = execSync('git pull origin main', { cwd: MOLE_DIR, encoding: 'utf8' })
    const updated = !pullOutput.includes('Already up to date') && !pullOutput.includes('最新')

    // Check binaries existence and ensure executable
    const statusBin = resolve(MOLE_DIR, 'bin/status-go')
    const analyzeBin = resolve(MOLE_DIR, 'bin/analyze-go')
    let binaryStatus = 'Binaries ready'

    if (!existsSync(statusBin) || !existsSync(analyzeBin)) {
      // Try to download prebuilt arm64/amd64 binaries
      const arch = process.arch === 'arm64' ? 'arm64' : 'amd64'
      const versionOutput = execSync(`"${MOLE_BIN}" --version 2>/dev/null || echo "1.46.0"`, { cwd: MOLE_DIR, encoding: 'utf8' }).trim()
      const versionMatch = versionOutput.match(/Mole version ([^\s\n]+)/i)
      const ver = versionMatch ? versionMatch[1] : '1.46.0'
      const tag = ver.startsWith('v') || ver.startsWith('V') ? `V${ver.replace(/^[vV]/, '')}` : `V${ver}`

      try {
        if (!existsSync(statusBin)) {
          execSync(`curl -fsSL https://github.com/tw93/mole/releases/download/${tag}/status-darwin-${arch} -o bin/status-go && chmod +x bin/status-go`, { cwd: MOLE_DIR })
        }
        if (!existsSync(analyzeBin)) {
          execSync(`curl -fsSL https://github.com/tw93/mole/releases/download/${tag}/analyze-darwin-${arch} -o bin/analyze-go && chmod +x bin/analyze-go`, { cwd: MOLE_DIR })
        }
        binaryStatus = 'Re-downloaded Go binaries for latest version'
      } catch (err) {
        binaryStatus = 'Note: Go binary download skipped/failed, fallback to shell scripts'
      }
    }

    const newCommit = execSync('git rev-parse --short HEAD', { cwd: MOLE_DIR, encoding: 'utf8' }).trim()
    const newVersionMatch = execSync(`"${MOLE_BIN}" --version 2>/dev/null || echo "1.46.0"`, { cwd: MOLE_DIR, encoding: 'utf8' }).trim().match(/Mole version ([^\s\n]+)/i)
    const newVersion = newVersionMatch ? newVersionMatch[1] : '1.46.0'

    res.json({
      success: true,
      updated,
      output: pullOutput.trim(),
      binaryStatus,
      version: newVersion,
      commit: newCommit
    })
  } catch (e) {
    res.status(500).json({ success: false, error: 'Failed to pull updates', details: e.message })
  }
})

export default router
