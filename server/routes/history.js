import { Router } from 'express'
import { spawn } from 'child_process'
import { MOLE_BIN, MOLE_DIR } from '../index.js'

const router = Router()

// GET /api/history
router.get('/', (_req, res) => {
  const proc = spawn(MOLE_BIN, ['history', '--json'], { cwd: MOLE_DIR })
  let buf = ''
  proc.stdout.on('data', d => (buf += d.toString()))
  proc.stderr.on('data', d => (buf += d.toString()))
  proc.on('close', code => {
    if (!buf.trim() && code === 0) {
      res.json([])
      return
    }
    try {
      const raw = buf.trim()
      const data = raw ? JSON.parse(raw) : []
      if (Array.isArray(data)) {
        res.json(data)
        return
      }
      if (Array.isArray(data.sessions)) {
        res.json(data.sessions.map((session, index) => ({
          id: `${session.command || 'operation'}-${session.started_at || index}`,
          action: session.command || 'Mole 任务操作',
          command: `mo ${session.command || ''}`.trim(),
          status: session.ended_at ? `已完成 · ${session.items || 0} 项 · ${session.size || '0B'}` : '未完整结束',
          timestamp: session.started_at,
          type: session.command || 'operation',
          details: `操作 ${session.operation_count || 0} 次 · 跳过 ${session.actions?.skipped || 0} · 失败 ${session.actions?.failed || 0}`
        })))
        return
      }
      res.json([])
    } catch {
      res.status(502).json({ error: 'Failed to parse Mole history output' })
    }
  })
  proc.on('error', error => {
    res.status(500).json({ error: 'Failed to start Mole history', details: error.message })
  })
})

export default router
