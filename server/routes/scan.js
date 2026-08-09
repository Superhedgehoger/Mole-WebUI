import { Router } from 'express'
import { spawn } from 'child_process'
import { MOLE_BIN, MOLE_DIR } from '../index.js'
import { randomUUID } from 'crypto'

const router = Router()

// Helper: parse human size to bytes
function parseSizeToBytes(str) {
  if (!str) return 0
  const match = str.match(/([\d.]+)\s*([KMGTP]?B)/i)
  if (!match) return 0
  const val = parseFloat(match[1])
  const unit = match[2].toUpperCase()
  switch (unit) {
    case 'KB': return Math.round(val * 1024)
    case 'MB': return Math.round(val * 1024 * 1024)
    case 'GB': return Math.round(val * 1024 * 1024 * 1024)
    case 'TB': return Math.round(val * 1024 * 1024 * 1024 * 1024)
    default: return Math.round(val)
  }
}

// Strip ANSI terminal color escape codes
function stripAnsi(str) {
  return str.replace(/\x1B(?:\[[0-9;?]*[a-zA-Z]|\][^\a]*\a|[=><~]|[@-_])/g, '')
}

// Categorize items based on name & path keywords
function categorizeItem(name, path) {
  const text = (name + ' ' + (path || '')).toLowerCase()
  if (text.includes('xcode') || text.includes('swiftpm') || text.includes('node') || text.includes('gradle') || text.includes('maven') || text.includes('pypoetry') || text.includes('jetbrains') || text.includes('target') || text.includes('build')) {
    return 'dev_tools'
  }
  if (text.includes('huggingface') || text.includes('ollama') || text.includes('codex') || text.includes('cursor') || text.includes('ai') || text.includes('model')) {
    return 'ai_tools'
  }
  if (text.includes('safari') || text.includes('chrome') || text.includes('browser') || text.includes('firefox') || text.includes('edge') || text.includes('brave')) {
    return 'browser'
  }
  if (text.includes('wechat') || text.includes('weixin') || text.includes('telegram') || text.includes('slack') || text.includes('lark') || text.includes('feishu') || text.includes('dingtalk') || text.includes('discord')) {
    return 'messaging'
  }
  if (text.includes('log') || text.includes('diagnostic') || text.includes('crash')) {
    return 'logs'
  }
  if (text.includes('system') || text.includes('darwin') || text.includes('spotlight') || text.includes('font') || text.includes('help')) {
    return 'system_cache'
  }
  if (text.includes('leftover') || text.includes('uninstalled') || text.includes('orphan') || text.includes('uninstall')) {
    return 'residuals'
  }
  return 'app_cache'
}

const CATEGORY_META = {
  app_cache: {
    name: 'App 缓存',
    icon: 'Box',
    desc: '应用临时文件，下次启动会重新生成',
    recommended: true
  },
  system_cache: {
    name: '系统缓存',
    icon: 'Settings',
    desc: 'macOS 系统缓存，会自动重建',
    recommended: true
  },
  logs: {
    name: '日志档案',
    icon: 'FileText',
    desc: '诊断日志与崩溃报告，过旧的移入废纸篓',
    recommended: true
  },
  dev_tools: {
    name: '开发工具',
    icon: 'Wrench',
    desc: 'Xcode / SwiftPM / node / gradle 等开发缓存，首次构建会稍慢',
    recommended: true
  },
  ai_tools: {
    name: 'AI 工具',
    icon: 'Cpu',
    desc: '临时 AI 应用缓存，对话、项目和本地模型会保留',
    recommended: true
  },
  browser: {
    name: '浏览器',
    icon: 'Globe',
    desc: '浏览器缓存，登录状态和历史记录会保留',
    recommended: true
  },
  messaging: {
    name: '通讯工具',
    icon: 'MessageSquare',
    desc: '聊天 App 缓存，旧图片视频清理后需重新下载',
    recommended: false
  },
  residuals: {
    name: '已卸载应用残留',
    icon: 'Trash2',
    desc: '应用已不在电脑上，这些数据仍留在磁盘里',
    recommended: true
  },
  misc: {
    name: '其它零散缓存',
    icon: 'Archive',
    desc: '系统及其它应用分散垃圾缓存',
    recommended: true
  }
}

const scanJobs = new Map()
let activeJobId = null
const JOB_TIMEOUT_MS = 5 * 60 * 1000
const JOB_RETENTION_MS = 10 * 60 * 1000

function parseScanOutput(rawOutput) {
  const cleanText = stripAnsi(rawOutput)
  const lines = cleanText.split('\n')

  const categoryMap = {}
  Object.keys(CATEGORY_META).forEach(catId => {
    categoryMap[catId] = {
      id: catId,
      name: CATEGORY_META[catId].name,
      icon: CATEGORY_META[catId].icon,
      desc: CATEGORY_META[catId].desc,
      recommended: CATEGORY_META[catId].recommended,
      selected: CATEGORY_META[catId].recommended,
      totalCount: 0,
      selectedCount: 0,
      totalSize: 0,
      selectedSize: 0,
      items: []
    }
  })

  let itemIdCounter = 1
  lines.forEach(line => {
    const trimmed = line.trim()
    const itemMatch = trimmed.match(
      /^[→\-\*]\s*([^·\n]+?)\s*·\s*(\d+)\s*items?\s*,\s*([\d.]+\s*[KMGTP]?B)\s*dry\b/i
    )
    if (!itemMatch || !itemMatch[1]) return

    const name = itemMatch[1].trim()
    if (
      name.includes('Clean Your Mac') ||
      name.includes('Dry Run Mode') ||
      name.includes('Whitelist') ||
      name.startsWith('User essentials')
    ) return

    const count = parseInt(itemMatch[2] || '1', 10)
    const sizeStr = itemMatch[3] || '0B'
    const bytes = parseSizeToBytes(sizeStr)
    const catId = categorizeItem(name, '')
    const item = {
      id: `item-${itemIdCounter++}`,
      name,
      count,
      size: bytes,
      formattedSize: sizeStr !== '0B' ? sizeStr : '0 B',
      selected: CATEGORY_META[catId].recommended,
      desc: name
    }

    categoryMap[catId].items.push(item)
    categoryMap[catId].totalCount += count
    categoryMap[catId].totalSize += bytes
    if (item.selected) {
      categoryMap[catId].selectedCount += count
      categoryMap[catId].selectedSize += bytes
    }
  })

  const categories = Object.values(categoryMap).filter(c => c.items.length > 0)
  return {
    categories,
    totalSize: categories.reduce((acc, c) => acc + c.totalSize, 0),
    selectedSize: categories.reduce((acc, c) => acc + c.selectedSize, 0),
    totalCount: categories.reduce((acc, c) => acc + c.totalCount, 0),
    selectedCount: categories.reduce((acc, c) => acc + c.selectedCount, 0),
    empty: categories.length === 0,
    message: categories.length > 0 ? undefined : '当前没有检测到可清理项目'
  }
}

function terminateJobProcess(job) {
  if (!job?.process || job.process.killed) return
  try {
    if (job.process.pid) process.kill(-job.process.pid, 'SIGTERM')
    else job.process.kill('SIGTERM')
  } catch {
    try { job.process.kill('SIGTERM') } catch {}
  }
}

function startScanJob() {
  const id = randomUUID()
  const startedAt = Date.now()
  const proc = spawn(MOLE_BIN, ['clean', '--dry-run'], {
    cwd: MOLE_DIR,
    env: { ...process.env, MOLE_DRY_RUN: '1' },
    detached: true
  })
  const job = {
    id,
    status: 'running',
    startedAt,
    updatedAt: startedAt,
    rawOutput: '',
    process: proc,
    result: null,
    error: null
  }
  scanJobs.set(id, job)
  activeJobId = id

  let rawOutput = ''
  const timeout = setTimeout(() => {
    if (job.status !== 'running') return
    job.status = 'failed'
    job.error = '清理预览扫描超过 5 分钟，已安全停止'
    job.updatedAt = Date.now()
    terminateJobProcess(job)
    if (activeJobId === id) activeJobId = null
  }, JOB_TIMEOUT_MS)

  const collectOutput = data => {
    rawOutput += data.toString()
    job.rawOutput = rawOutput
    job.updatedAt = Date.now()
  }
  proc.stdout.on('data', collectOutput)
  proc.stderr.on('data', collectOutput)

  proc.on('error', error => {
    clearTimeout(timeout)
    job.status = 'failed'
    job.error = `无法启动 Mole 扫描：${error.message}`
    job.updatedAt = Date.now()
    if (activeJobId === id) activeJobId = null
  })

  proc.on('close', (code) => {
    clearTimeout(timeout)
    job.process = null
    if (job.status !== 'running') {
      setTimeout(() => scanJobs.delete(id), JOB_RETENTION_MS)
      return
    }
    if (code !== 0) {
      const details = stripAnsi(rawOutput).trim().split('\n').filter(Boolean).slice(-3).join('\n')
      job.status = 'failed'
      job.error = details || `Mole 扫描异常退出（代码 ${code}）`
    } else {
      job.status = 'completed'
      job.result = parseScanOutput(rawOutput)
    }
    job.updatedAt = Date.now()
    job.rawOutput = ''
    if (activeJobId === id) activeJobId = null
    setTimeout(() => scanJobs.delete(id), JOB_RETENTION_MS)
  })

  return job
}

function serializeJob(job) {
  const endTime = job.status === 'running' ? Date.now() : job.updatedAt
  const elapsedSeconds = Math.max(0, Math.round((endTime - job.startedAt) / 1000))
  return {
    id: job.id,
    status: job.status,
    elapsedSeconds,
    message: job.status === 'running'
      ? `Mole 正在安全扫描，已运行 ${elapsedSeconds} 秒`
      : undefined,
    result: job.status === 'completed' ? job.result : undefined,
    error: job.status === 'failed' ? job.error : undefined
  }
}

// POST /api/scan/clean - create or reuse a background dry-run scan
router.post('/clean', (_req, res) => {
  const activeJob = activeJobId ? scanJobs.get(activeJobId) : null
  const job = activeJob?.status === 'running' ? activeJob : startScanJob()
  res.status(activeJob ? 200 : 202).json(serializeJob(job))
})

// GET /api/scan/clean/:id - poll a background scan
router.get('/clean/:id', (req, res) => {
  const job = scanJobs.get(req.params.id)
  if (!job) return res.status(404).json({ error: '扫描任务不存在或已过期' })
  res.json(serializeJob(job))
})

export default router
