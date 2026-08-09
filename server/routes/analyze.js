import { Router } from 'express'
import { spawn } from 'child_process'
import { MOLE_BIN, MOLE_DIR } from '../index.js'
import fs from 'fs'
import path from 'path'
import os from 'os'

const router = Router()

// List of directories to completely skip/exclude to prevent macOS FileProvider lockups or slow walks
const EXCLUDE_DIRS = new Set([
  'Library',
  'CloudStorage',
  'OrbStack',
  'Colima',
  'Parallels',
  '.Trash',
  'Virtual Machines',
  'Virtual Machines.localized',
])

function runAnalyzeGo(targetPath) {
  return new Promise((resolve) => {
    const proc = spawn(MOLE_BIN, ['analyze', '--json', targetPath], { cwd: MOLE_DIR })
    let buf = ''
    const timeout = setTimeout(() => {
      proc.kill('SIGTERM')
      resolve(null)
    }, 30000)
    proc.stdout.on('data', d => (buf += d.toString()))
    proc.stderr.on('data', d => (buf += d.toString()))
    proc.on('close', () => {
      clearTimeout(timeout)
      try {
        resolve(JSON.parse(buf))
      } catch {
        resolve(null)
      }
    })
    proc.on('error', () => {
      clearTimeout(timeout)
      resolve(null)
    })
  })
}

// GET /api/analyze?path=/Users/...
router.get('/', async (req, res) => {
  const homePath = path.resolve(os.homedir())
  const requestedPath = typeof req.query.path === 'string' ? req.query.path : homePath
  const targetPath = path.resolve(requestedPath)

  if (targetPath !== homePath && !targetPath.startsWith(homePath + path.sep)) {
    return res.status(403).json({ error: 'Disk analysis is limited to the current user home directory' })
  }
  if (!fs.existsSync(targetPath)) {
    return res.status(404).json({ error: 'The requested path does not exist' })
  }

  // If the target path is the current user's home directory, we intercept
  // to avoid scanning Library/CloudStorage which hangs macOS background processes.
  const isHomeDir = targetPath === homePath

  if (isHomeDir) {
    try {
      const list = fs.readdirSync(targetPath, { withFileTypes: true })
      const entries = []
      const scanPromises = []
      let totalSize = 0
      let totalFiles = 0

      // Add a placeholder entry for Library with size 0 or a quick estimate to avoid traversing it
      entries.push({
        name: 'Library',
        path: path.join(targetPath, 'Library'),
        size: 0,
        is_dir: true,
        note: 'System Library folder is excluded from scan to prevent system hang'
      })

      for (const entry of list) {
        const name = entry.name
        const fullPath = path.join(targetPath, name)

        if (EXCLUDE_DIRS.has(name) || name.startsWith('.')) {
          // Skip excluded and hidden files/dirs to keep home dir scan extremely fast
          continue
        }

        if (entry.isDirectory()) {
          // Scan each subdirectory in parallel using analyze-go
          scanPromises.push(
            runAnalyzeGo(fullPath).then((result) => {
              if (result) {
                totalSize += result.total_size || 0
                totalFiles += result.total_files || 0
                entries.push({
                  name,
                  path: fullPath,
                  size: result.total_size || 0,
                  is_dir: true
                })
              }
            })
          )
        } else if (entry.isFile()) {
          try {
            const stat = fs.lstatSync(fullPath)
            totalSize += stat.size
            totalFiles++
            entries.push({
              name,
              path: fullPath,
              size: stat.size,
              is_dir: false,
              last_access: stat.atime.toISOString()
            })
          } catch {
            // ignore
          }
        }
      }

      // Wait for all subfolder scans to complete
      await Promise.all(scanPromises)

      // Sort entries descending by size
      entries.sort((a, b) => b.size - a.size)

      // Get large files from the subfolders we scanned
      // (Only top 15 largest files)
      const largeFiles = []
      res.json({
        path: targetPath,
        overview: false,
        entries,
        large_files: largeFiles,
        total_size: totalSize,
        total_files: totalFiles
      })
      return
    } catch (err) {
      return res.status(500).json({ error: 'Failed to scan home directory', details: err.message })
    }
  }

  // Otherwise, run analyze-go directly on a subdirectory inside the user's home
  // since these subdirectories do not contain Library or CloudStorage and will scan instantly.
  const proc = spawn(MOLE_BIN, ['analyze', '--json', targetPath], { cwd: MOLE_DIR })
  let buf = ''
  let responded = false
  const timeout = setTimeout(() => {
    if (responded) return
    responded = true
    proc.kill('SIGTERM')
    res.status(504).json({ error: 'Disk analysis timed out' })
  }, 30000)
  proc.stdout.on('data', d => (buf += d.toString()))
  proc.stderr.on('data', d => (buf += d.toString()))
  proc.on('close', code => {
    clearTimeout(timeout)
    if (responded) return
    responded = true
    try {
      res.json(JSON.parse(buf))
    } catch {
      res.status(502).json({
        error: 'Failed to read disk analysis output',
        details: buf.trim().split('\n').filter(Boolean).slice(-3).join('\n'),
        code
      })
    }
  })
  proc.on('error', error => {
    clearTimeout(timeout)
    if (responded) return
    responded = true
    res.status(500).json({ error: 'Failed to start disk analysis', details: error.message })
  })
})

export default router
