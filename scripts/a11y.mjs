// @ts-check

import axe from 'axe-core'
import { app, BrowserWindow } from 'electron'
import { createReadStream } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const lateSave = path.join(root, 'Sample_Saves', 'Singularity 294.txt')
const phoneUserAgent =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'

const mimeTypes = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
}

const generatedFiles = {
  '/': 'index.html',
  '/dist/out.js': 'node_modules/.cache/a11y/out.js',
  '/mockServiceWorker.js': 'node_modules/msw/lib/mockServiceWorker.js'
}

const runs = [
  { name: 'new game, desktop', width: 1400, height: 900 },
  { name: 'late game, desktop', width: 1400, height: 900, save: lateSave },
  { name: 'late game, mobile', width: 390, height: 844, save: lateSave, userAgent: phoneUserAgent }
]

const server = createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
  const file = path.join(root, generatedFiles[pathname] ?? pathname)
  if (!file.startsWith(root)) {
    response.writeHead(403).end()
    return
  }
  createReadStream(file)
    .on('open', () => response.setHeader('content-type', mimeTypes[path.extname(file)] ?? 'application/octet-stream'))
    .on('error', () => response.writeHead(404).end())
    .pipe(response)
})

const closeDialogs = `(async () => {
  for (let i = 0; i < 20; i++) {
    const button = ['ok_alert', 'ok_infoAlert', 'cancel_confirm', 'cancel_prompt', 'exitOffline']
      .map((id) => document.getElementById(id))
      .find((element) => element.checkVisibility({ visibilityProperty: true }))
    if (button === undefined) return
    button.click()
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error('Dialogs are still open')
})()`

const audit = `(async () => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const found = new Map()
  const views = []

  const check = async (view) => {
    views.push(view)
    const { violations } = await axe.run(document, {
      resultTypes: ['violations'],
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
    })
    for (const { id, impact, help, helpUrl, nodes } of violations) {
      if (!found.has(id)) found.set(id, { id, impact, help, helpUrl, targets: {} })
      for (const node of nodes) {
        found.get(id).targets[node.target.join(' ')] ??= { view, html: node.html, summary: node.failureSummary }
      }
    }
  }

  const visible = (element) => element.checkVisibility({ visibilityProperty: true })
  if (!visible(document.querySelector('#tabrow'))) document.querySelector('#mobileMenuToggle').click()
  const tabs = [...document.querySelectorAll('#tabrow > button')].filter(visible)
  if (!tabs.length) throw new Error('No game tabs were available to audit')
  for (const tab of tabs) {
    tab.click()
    await wait(300)
    const subTabs = [...document.querySelectorAll('main > .active-tab [aria-current]')]
      .filter(visible)
    if (subTabs.length === 0) await check(tab.id)
    for (const subTab of subTabs) {
      subTab.click()
      await wait(300)
      await check(tab.id + ' > ' + subTab.id)
    }
  }

  return { violations: [...found.values()], views }
})()`

/** @param {typeof runs[number]} run */
const auditRun = async ({ name, width, height, save, userAgent }) => {
  const window = new BrowserWindow({
    show: false,
    width,
    height,
    useContentSize: true,
    webPreferences: { backgroundThrottling: false, partition: name }
  })
  const { webContents } = window
  if (userAgent !== undefined) webContents.setUserAgent(userAgent)

  const address = /** @type {import('node:net').AddressInfo} */ (server.address())
  await window.loadURL(`http://localhost:${address.port}/`)
  await webContents.executeJavaScript(`(async () => {
    while (!window.player) await new Promise((resolve) => setTimeout(resolve, 100))
  })()`)
  await wait(1000)
  await webContents.executeJavaScript(closeDialogs)

  if (save !== undefined) {
    webContents.debugger.attach('1.3')
    const { root: documentNode } = await webContents.debugger.sendCommand('DOM.getDocument')
    const { nodeId } = await webContents.debugger.sendCommand('DOM.querySelector', {
      nodeId: documentNode.nodeId,
      selector: '#importfile'
    })
    await webContents.debugger.sendCommand('DOM.setFileInputFiles', { nodeId, files: [save] })
    await wait(6000)
    await webContents.executeJavaScript(closeDialogs)
  }

  await webContents.executeJavaScript(axe.source + ';undefined')
  const { violations, views } = await webContents.executeJavaScript(audit)
  window.destroy()

  console.log(`\n${name}: ${violations.length} failing rules in ${views.length} views`)
  for (const { id, impact, help, helpUrl, targets } of violations) {
    const entries = Object.entries(targets)
    console.log(`\n[${impact}] ${id}: ${help} (${entries.length})\n  ${helpUrl}`)
    for (const [target, { view, html, summary }] of entries) {
      console.log(`  ${target}  [${view}]\n    ${html.slice(0, 160)}\n    ${summary.replace(/\s+/g, ' ')}`)
    }
  }

  return violations.length
}

app.on('window-all-closed', () => {})

const runAudits = async () => {
  await Promise.all([app.whenReady(), new Promise((resolve) => server.listen(0, 'localhost', () => resolve(null)))])
  let failures = 0
  for (const run of runs) {
    failures += await auditRun(run)
  }
  app.exit(failures > 0 ? 1 : 0)
}

runAudits().catch((error) => {
  console.error(error)
  app.exit(1)
})
