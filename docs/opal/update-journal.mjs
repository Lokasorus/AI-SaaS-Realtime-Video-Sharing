import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = fileURLToPath(new URL('../../', import.meta.url))
const runtime = resolve(repo, '..', '.opal-monitor')
const cursor = resolve(runtime, 'journal-checkpoint.json')
const journal = resolve(repo, 'docs/opal/updates.md')

function run(command, args) {
  return spawnSync(command, args, {
    cwd: repo,
    encoding: 'utf8',
    timeout: 10 * 60_000,
    windowsHide: true,
  })
}

function update() {
  const snapshot = run(process.execPath, ['docs/opal/monitor.mjs', '--once'])
  if (snapshot.status !== 0) throw new Error('Git snapshot failed')
  const latest = JSON.parse(snapshot.stdout)
  const previous = existsSync(cursor) ? JSON.parse(readFileSync(cursor, 'utf8')) : null
  if (previous?.fingerprint === latest.fingerprint) return

  const check = run(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '--incremental', 'false'])
  const diagnosticCodes = [...(check.stdout || '').matchAll(/error TS(\d+):/g)].map(match => match[1])
  const typecheck = check.status === 0 ? 'passed' : `exit ${check.status ?? 'unavailable'}, diagnostic codes: ${diagnosticCodes.join(', ') || 'none'}`
  const committed = run('git', ['log', '--format=%h %s', `${previous?.head ?? '900f027'}..${latest.head}`])
  const date = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
  }).format(new Date(latest.observedAt))
  const changes = latest.changes.map(({ path, status }) => `- \`${path.replaceAll('\\`', '')}\` · Git status \`${status.trim()}\``)
  const routes = latest.changes
    .filter(({ path, status }) => /^app\/(?:.*\/)?(?:page|route)\.[tj]sx?$/.test(path) && !status.includes('D'))
    .map(({ path }) => '/' + path.split('/').slice(1, -1).filter(segment => !segment.startsWith('(')).join('/'))
  const entries = [
    `## ${date} IST · ${latest.head.slice(0, 7)}`,
    '',
    `Branch \`${latest.branch}\`. ${latest.changes.length} changed source paths in the working tree. TypeScript ${typecheck}.`,
    '',
  ]
  if (committed.stdout.trim()) {
    entries.push('Commits since the previous capture', '', ...committed.stdout.trim().split(/\r?\n/).map(line => `- ${line}`), '')
  }
  if (changes.length) entries.push('Working tree', '', ...changes, '')
  if (routes.length) entries.push(`App Router files touched include ${routes.map(route => '\`' + route + '\`').join(', ')}. The file paths describe route patterns. Runtime behavior requires testing.`, '')
  if (!existsSync(journal)) writeFileSync(journal, '# Opal AI automated journal updates\n')
  appendFileSync(journal, '\n' + entries.join('\n') + '\n')
  writeFileSync(cursor, JSON.stringify({ head: latest.head, fingerprint: latest.fingerprint }))
}

mkdirSync(runtime, { recursive: true })
try {
  update()
} catch (error) {
  appendFileSync(resolve(runtime, 'journal-errors.log'), `${new Date().toISOString()} ${error.message}\n`)
  process.exitCode = 1
}
