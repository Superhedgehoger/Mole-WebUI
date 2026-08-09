import { Router } from 'express'
import { spawn } from 'child_process'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { MOLE_BIN, MOLE_DIR } from '../index.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const router = Router()

function getAllowedCommands() {
  return JSON.parse(
    readFileSync(resolve(__dirname, '../commands.json'), 'utf8')
  )
}

// POST /api/exec  { command, args }
// For one-shot commands that return quickly (e.g. mo --version, mo optimize --dry-run)
router.post('/', (req, res) => {
  const { command, args = [] } = req.body

  const commandConfig = getAllowedCommands().find(c => c.command === command)
  if (!commandConfig) {
    return res.status(403).json({ error: `Command '${command}' is not in the allowlist` })
  }

  const requestedArgs = Array.isArray(args) ? args : []
  const allowedArgs = new Set([
    ...(commandConfig.args || []),
    ...(commandConfig.dryRunArgs || [])
  ])
  if (
    requestedArgs.some(arg => typeof arg !== 'string' || !allowedArgs.has(arg)) ||
    requestedArgs.length > allowedArgs.size
  ) {
    return res.status(403).json({ error: 'One or more command arguments are not allowed' })
  }

  const proc = spawn(MOLE_BIN, [command, ...requestedArgs], {
    cwd: MOLE_DIR,
    env: { ...process.env, TERM: 'xterm-256color' }
  })

  let stdout = ''
  let stderr = ''
  proc.stdout.on('data', d => (stdout += d.toString()))
  proc.stderr.on('data', d => (stderr += d.toString()))
  proc.on('close', code => {
    res.json({ code, stdout, stderr })
  })
  proc.on('error', error => {
    res.status(500).json({ error: 'Failed to start Mole command', details: error.message })
  })
})

export default router
