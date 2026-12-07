import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, lstatSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = fileURLToPath(new URL('../../', import.meta.url))
const outputDirectory = resolve(repo, '..', '.opal-monitor')
const activityLog = resolve(outputDirectory, 'activity.jsonl')
const errorLog = resolve(outputDirectory, 'errors.log')
const sourceFile = /(?:\.(?:tsx?|jsx?|mjs|cjs|css|scss|sql|prisma|json|md|ya?ml)$|(?:^|\/)bun\.lock$)/i
const privatePath = /(?:^|\/)(?:\.[^/]+|[^/]*(?:secret|credential|token|password|private[-_]?key)[^/]*)(?:\/|$)/i
let previousSignature

function git(...args) {
  const result = spawnSync('git', args, {
    cwd: repo,
    encoding: 'utf8',
    windowsHide: true,
  })
  if (result.status !== 0) throw new Error(`Git ${args[0]} failed`)
  return result.stdout
}

function capture() {
  const head = git('rev-parse', '--verify', 'HEAD').trim()
  const [branch, ...entries] = git(
    'status', '--porcelain=v1', '-z', '--branch', '--no-renames',
    '--untracked-files=all', '--', '.', ':(exclude)docs/opal/**',
  ).split('\0')
  const changes = []
  const fileVersions = []

  for (const entry of entries) {
    const path = entry.slice(3)
    if (!sourceFile.test(path) || privatePath.test(path)) continue

    const stat = lstatSync(resolve(repo, path), { throwIfNoEntry: false })
    if (stat && !stat.isFile()) continue
    changes.push({ status: entry.slice(0, 2), path })
    fileVersions.push(stat && [stat.mtimeMs, stat.size])
  }

  const state = { head, branch: branch.slice(3).split('...')[0], changes }
  const signature = createHash('sha256').update(JSON.stringify([state, fileVersions])).digest('hex')
  const snapshot = { observedAt: new Date().toISOString(), ...state, fingerprint: signature }
  if (signature !== previousSignature) {
    appendFileSync(activityLog, `${JSON.stringify(snapshot)}\n`)
    previousSignature = signature
  }
  return snapshot
}

mkdirSync(outputDirectory, { recursive: true })
try {
  const lastLine = readFileSync(activityLog, 'utf8').trimEnd().split('\n').at(-1)
  previousSignature = JSON.parse(lastLine).fingerprint
} catch (error) {
  if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error
}
const snapshot = capture()
if (process.argv.includes('--once')) {
  console.log(JSON.stringify(snapshot))
} else {
  setInterval(() => {
    try {
      capture()
    } catch (error) {
      appendFileSync(errorLog, `${new Date().toISOString()} ${error.code ?? 'CAPTURE_FAILED'}\n`)
    }
  }, 30_000)
}
