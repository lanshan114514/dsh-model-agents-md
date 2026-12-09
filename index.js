import { readFileSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const name = 'model-agents-md'
export const inject = ['systemPrompt']

const DEFAULT_RULES = [
  {
    matchProvider: ['deepseek'],
    matchModel: ['deepseek'],
    excludeModel: [],
    file: 'AGENTS.deepseek.md',
  },
]

function toLowerList(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter(item => typeof item === 'string')
    .map(item => item.trim().toLowerCase())
    .filter(item => item.length > 0)
}

export function normalizeRules(config) {
  const raw = Array.isArray(config?.rules) && config.rules.length > 0
    ? config.rules
    : DEFAULT_RULES

  return raw
    .filter(rule => rule && typeof rule.file === 'string' && rule.file.trim().length > 0)
    .map(rule => ({
      matchProvider: toLowerList(rule.matchProvider),
      matchModel: toLowerList(rule.matchModel),
      excludeModel: toLowerList(rule.excludeModel),
      file: rule.file.trim(),
    }))
}

export function resolveHomeDir() {
  const envHome = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  return envHome.length > 0 ? envHome : path.join(os.homedir(), '.dsh')
}

export function resolveRuleFile(file, homeDir = resolveHomeDir()) {
  if (file.startsWith('~/') || file.startsWith('~\\')) {
    return path.join(os.homedir(), file.slice(2))
  }
  if (path.isAbsolute(file)) return file
  return path.join(homeDir, file)
}

export function matchesRule(rule, selection) {
  if (!selection) return false
  const provider = typeof selection.provider === 'string' ? selection.provider.toLowerCase() : ''
  const model = typeof selection.model === 'string' ? selection.model.toLowerCase() : ''
  if (!provider && !model) return false

  if (rule.excludeModel.some(token => model.includes(token))) {
    return false
  }

  const providerHit = rule.matchProvider.some(token => provider.includes(token))
  const modelHit = rule.matchModel.some(token => model.includes(token))
  return providerHit || modelHit
}

function readCachedFile(filePath, cache) {
  try {
    const stat = statSync(filePath)
    if (!stat.isFile()) {
      cache.delete(filePath)
      return ''
    }
    const prev = cache.get(filePath)
    if (prev && prev.mtimeMs === stat.mtimeMs && prev.size === stat.size) {
      return prev.text
    }
    const text = readFileSync(filePath, 'utf8').trim()
    cache.set(filePath, { mtimeMs: stat.mtimeMs, size: stat.size, text })
    return text
  } catch {
    cache.delete(filePath)
    return ''
  }
}

export function buildSectionText(rules, selection, cache, homeDir = resolveHomeDir()) {
  if (!selection) return ''
  const seenPaths = new Set()
  const parts = []

  for (const rule of rules) {
    if (!matchesRule(rule, selection)) continue
    const absPath = resolveRuleFile(rule.file, homeDir)
    if (seenPaths.has(absPath)) continue
    seenPaths.add(absPath)

    const body = readCachedFile(absPath, cache)
    if (body.length > 0) {
      parts.push(body)
    }
  }

  return parts.join('\n\n')
}

export function apply(ctx, config = {}) {
  const rules = normalizeRules(config)
  const cache = new Map()
  const order = typeof config?.order === 'number' && Number.isFinite(config.order)
    ? config.order
    : 10150

  ctx.systemPrompt.section({
    name: 'local:model-agents-md',
    order,
    interpolate: false,
    text(context) {
      return buildSectionText(rules, context?.modelSelection, cache)
    },
  })

  ctx.effect(() => () => {
    cache.clear()
  })
}
