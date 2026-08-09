import express from 'express'
import cors from 'cors'
import { WebSocketServer } from 'ws'
import { createServer } from 'http'
import { spawn } from 'child_process'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'
import { readFileSync, existsSync } from 'fs'

import statusRouter from './routes/status.js'
import analyzeRouter from './routes/analyze.js'
import historyRouter from './routes/history.js'
import execRouter from './routes/exec.js'
import updateRouter from './routes/update.js'
import scanRouter from './routes/scan.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

// ── Mole engine path ──────────────────────────────────────────────────────────
export const MOLE_DIR = existsSync(resolve(__dirname, '../core'))
  ? resolve(__dirname, '../core')
  : existsSync(resolve(__dirname, '../Mole'))
    ? resolve(__dirname, '../Mole')
    : resolve(__dirname, '../../Mole')
export const MOLE_BIN = resolve(MOLE_DIR, 'mo')

const app = express()
const server = createServer(app)

const LOCAL_ORIGINS = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
])

app.use(cors({
  origin(origin, callback) {
    if (!origin || LOCAL_ORIGINS.has(origin)) return callback(null, true)
    callback(new Error('Origin is not allowed'))
  }
}))
app.use(express.json())
app.use((req, res, next) => {
  const host = (req.headers.host || '').split(':')[0]
  if (host && !['localhost', '127.0.0.1', '[::1]'].includes(host)) {
    return res.status(403).json({ error: 'Mole WebUI only accepts local requests' })
  }
  next()
})

// ── REST routes ───────────────────────────────────────────────────────────────
app.use('/api/status', statusRouter)
app.use('/api/analyze', analyzeRouter)
app.use('/api/history', historyRouter)
app.use('/api/exec', execRouter)
app.use('/api/update', updateRouter)
app.use('/api/scan', scanRouter)

// ── Commands registry ─────────────────────────────────────────────────────────
app.get('/api/commands', (_req, res) => {
  const commands = JSON.parse(
    readFileSync(resolve(__dirname, 'commands.json'), 'utf8')
  )
  res.json(commands)
})

// ── Version ───────────────────────────────────────────────────────────────────
app.get('/api/version', (_req, res) => {
  const proc = spawn(MOLE_BIN, ['--version'])
  let output = ''
  proc.stdout.on('data', d => (output += d.toString()))
  proc.stderr.on('data', d => (output += d.toString()))
  proc.on('close', () => res.json({ version: output.trim() }))
})

// ── WebSocket: real-time status stream ────────────────────────────────────────
const wss = new WebSocketServer({ server })

wss.on('connection', (ws, req) => {
  const origin = req.headers.origin
  if (origin && !LOCAL_ORIGINS.has(origin)) {
    ws.close(1008, 'Origin is not allowed')
    return
  }

  const url = new URL(req.url, 'http://localhost')
  const channel = url.searchParams.get('channel') || 'status'
  const send = (payload) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload))
  }

  if (channel === 'status') {
    let timer = null
    let closed = false
    const scheduleNext = () => {
      if (!closed) timer = setTimeout(pollStatus, 2000)
    }
    const pollStatus = () => {
      if (closed || ws.readyState !== ws.OPEN) return
      const proc = spawn(MOLE_BIN, ['status', '--json'])
      let buf = ''
      proc.stdout.on('data', d => (buf += d.toString()))
      proc.on('close', () => {
        try {
          const data = JSON.parse(buf)
          send({ type: 'status', data })
        } catch (e) {
          send({ type: 'status_error', data: 'Unable to read live system status' })
        }
        scheduleNext()
      })
      proc.on('error', () => {
        send({ type: 'status_error', data: 'Unable to start Mole status' })
        scheduleNext()
      })
    }

    pollStatus()
    ws.on('close', () => {
      closed = true
      if (timer) clearTimeout(timer)
    })
    return
  }

  if (channel === 'exec') {
    let activeProc = null

    ws.on('message', raw => {
      let msg
      try { msg = JSON.parse(raw) } catch { return }

      if (msg.type === 'kill') {
        if (activeProc) {
          try { activeProc.kill('SIGTERM') } catch {}
          activeProc = null
        }
        send({ type: 'exit', code: 130 })
        return
      }

      // Handle interactive stdin for currently running process
      if (msg.type === 'stdin') {
        if (activeProc && activeProc.stdin && activeProc.stdin.writable) {
          activeProc.stdin.write(msg.data)
        }
        return
      }

      // If spawning a new command while one is running, kill previous
      if (activeProc) {
        try { activeProc.kill() } catch {}
        activeProc = null
      }

      // Safety: only allow commands listed in commands.json
      const commands = JSON.parse(
        readFileSync(resolve(__dirname, 'commands.json'), 'utf8')
      )
      const cmdName = msg.command || msg.cmd
      const command = commands.find(c => c.command === cmdName)
      if (!command) {
        send({ type: 'error', data: 'Command not allowed: ' + cmdName })
        return
      }

      const requestedArgs = Array.isArray(msg.args) ? msg.args : []
      const allowedArgs = new Set([...(command.args || []), ...(command.dryRunArgs || [])])
      if (
        requestedArgs.some(arg => typeof arg !== 'string' || !allowedArgs.has(arg)) ||
        requestedArgs.length > allowedArgs.size
      ) {
        send({ type: 'error', data: 'One or more command arguments are not allowed' })
        return
      }

      const args = [cmdName, ...requestedArgs]
      
      // 在 macOS 下使用系统自带的 `script` 工具分配真实 Pseudo-Terminal (PTY)，
      // 解决 Node 管道传参导致 `[[ -t 0 ]]` 判断非终端进而直接显示 "Running in non-interactive mode" 并跳过交互菜单的问题
      let cmdToRun = MOLE_BIN
      let cmdArgs = args
      let isScriptPty = false
      if (process.platform === 'darwin') {
        cmdToRun = 'script'
        cmdArgs = ['-q', '-F', '-e', '/dev/null', MOLE_BIN, ...args]
        isScriptPty = true
      }

      const spawnDirectFallback = () => {
        const fbProc = spawn(MOLE_BIN, args, {
          cwd: MOLE_DIR,
          env: { ...process.env, TERM: 'xterm-256color', FORCE_COLOR: '1', MOLE_FORCE_TTY: '1' }
        })
        activeProc = fbProc
        fbProc.stdout.on('data', d => send({ type: 'stdout', data: d.toString() }))
        fbProc.stderr.on('data', d => send({ type: 'stderr', data: d.toString() }))
        fbProc.on('close', code => {
          if (activeProc === fbProc) activeProc = null
          send({ type: 'exit', code })
        })
        fbProc.on('error', err => send({ type: 'error', data: err.message }))
      }

      const proc = spawn(cmdToRun, cmdArgs, {
        cwd: MOLE_DIR,
        env: { ...process.env, TERM: 'xterm-256color', FORCE_COLOR: '1', MOLE_FORCE_TTY: '1' }
      })
      activeProc = proc

      proc.stdout.on('data', d => {
        const text = d.toString()
        if (isScriptPty && text.includes('openpty: Operation not permitted')) return
        send({ type: 'stdout', data: text })
      })
      proc.stderr.on('data', d => {
        const text = d.toString()
        if (isScriptPty && text.includes('openpty: Operation not permitted')) return
        send({ type: 'stderr', data: text })
      })
      proc.on('close', code => {
        if (isScriptPty && code !== 0 && activeProc === proc) {
          // 如果受限环境导致 script 分配 PTY 失败，自动降级回直接运行
          isScriptPty = false
          spawnDirectFallback()
          return
        }
        if (activeProc === proc) activeProc = null
        send({ type: 'exit', code })
      })
      proc.on('error', err => {
        if (activeProc === proc) activeProc = null
        send({ type: 'error', data: err.message })
      })

      ws.on('close', () => {
        if (activeProc) {
          try { activeProc.kill() } catch {}
          activeProc = null
        }
      })
    })
  }
})

// ── Static Client (Single-Port Production Serving) ────────────────────────────
const clientDist = resolve(__dirname, '../client/dist')
try {
  app.use(express.static(clientDist))
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api') && !req.path.startsWith('/ws')) {
      res.sendFile(resolve(clientDist, 'index.html'))
    }
  })
} catch {
  // ignore if dist not built yet
}

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = 3001
server.listen(PORT, '127.0.0.1', () => {
  console.log(`🐹 Mole WebUI server running locally at http://localhost:${PORT}`)
  console.log(`   Mole engine: ${MOLE_BIN}`)
})
