// @ts-check

import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { parseArgs } from 'node:util'
import { build, watch } from 'rolldown'

const platforms = new Set(['browser', 'steam', 'mobile'])

/** @param {string} value */
const stripQuotes = (value) => value.replace(/^\\?["']|\\?["']$/g, '')

const { values } = parseArgs({
  options: {
    platform: {
      type: 'string',
      default: 'browser'
    },
    outfile: {
      type: 'string',
      default: './dist/out.js'
    },
    prod: {
      type: 'boolean',
      default: true
    },
    dev: {
      type: 'boolean',
      default: false
    },
    minify: {
      type: 'boolean',
      default: true
    },
    watch: {
      type: 'boolean',
      default: false
    },
    sourcemap: {
      type: 'boolean',
      default: false
    },
    testing: {
      type: 'boolean',
      default: false
    }
  },
  allowNegative: true
})

const options = {
  platform: stripQuotes(values.platform),
  outfile: stripQuotes(values.outfile),
  prod: values.prod,
  dev: values.dev
}

if (options.dev) {
  options.prod = false
}

if (options.prod) {
  options.dev = false
}

if (!platforms.has(options.platform)) {
  throw new Error(`Invalid platform "${options.platform}". Expected one of: ${[...platforms].join(', ')}`)
}

/** @type {import('rolldown').BuildOptions} */
const buildOptions = {
  input: 'src/Synergism.ts',
  platform: 'browser',
  transform: {
    target: ['chrome58', 'firefox57', 'safari11', 'edge29'],
    define: {
      PROD: `${options.prod}`,
      DEV: `${options.dev}`,
      PLATFORM: JSON.stringify(options.platform),
      TESTING: `${values.testing}`
    }
  },
  output: {
    file: options.outfile,
    format: 'iife',
    strict: true,
    codeSplitting: false,
    minify: values.minify ? true : 'dce-only',
    sourcemap: values.sourcemap
  },
  onLog (level, log, defaultHandler) {
    if (log.code !== 'MISSING_NAME_OPTION_FOR_IIFE_EXPORT') {
      defaultHandler(level, log)
    }
  },
  plugins: [bundleSummaryPlugin()]
}

if (values.watch) {
  const watcher = watch(buildOptions)

  watcher.on('event', async (event) => {
    if (event.code === 'ERROR') {
      console.error(event.error.message)
    }

    if (event.code === 'ERROR' || event.code === 'BUNDLE_END') {
      await event.result.close()
    }
  })

  console.log(`Watching ${options.platform} build -> ${options.outfile}`)
} else {
  await build(buildOptions)
}

/** @returns {import('rolldown').Plugin} */
function bundleSummaryPlugin () {
  let start = 0

  return {
    name: 'bundle-summary',
    buildStart () {
      start = performance.now()
    },
    writeBundle (outputOptions, bundle) {
      const dir = path.relative(process.cwd(), path.dirname(outputOptions.file ?? options.outfile))

      for (const [file, output] of Object.entries(bundle)) {
        const content = output.type === 'chunk' ? output.code : output.source
        console.log(`${formatOutputPath(path.join(dir, file))}  ${formatBytes(Buffer.byteLength(content))}`)
      }

      console.log(`\nDone in ${Math.round(performance.now() - start)}ms`)
    }
  }
}

/** @param {string} file */
function formatOutputPath (file) {
  return path.normalize(file)
}

/** @param {number} bytes */
function formatBytes (bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toFixed(1)}mb`
  }

  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)}kb`
  }

  return `${bytes}b`
}
