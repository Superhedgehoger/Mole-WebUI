import { Router } from 'express'
import { spawn } from 'child_process'
import { MOLE_BIN, MOLE_DIR } from '../index.js'

const router = Router()

// GET /api/status  — returns mo status --json
router.get('/', (_req, res) => {
  const proc = spawn(MOLE_BIN, ['status', '--json'], { cwd: MOLE_DIR })
  let buf = ''
  proc.stdout.on('data', d => (buf += d.toString()))
  proc.stderr.on('data', d => (buf += d.toString()))
  proc.on('close', code => {
    try {
      res.json(JSON.parse(buf))
    } catch {
      res.status(500).json({ error: 'Failed to parse status output', raw: buf, code })
    }
  })
})

export default router
