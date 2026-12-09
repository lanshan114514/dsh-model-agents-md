import assert from 'node:assert/strict'
import {
  mkdtempSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import {
  buildSectionText,
  matchesRule,
  normalizeRules,
  resolveHomeDir,
  resolveRuleFile,
} from '../index.js'

const DEEPSEEK_RULE = {
  matchProvider: ['deepseek'],
  matchModel: ['deepseek'],
  excludeModel: [],
  file: 'AGENTS.deepseek.md',
}

test('normalizeRules falls back to the default DeepSeek rule', () => {
  for (const config of [undefined, null, {}, { rules: [] }]) {
    const rules = normalizeRules(config)
    assert.equal(rules.length, 1)
    assert.deepEqual(rules[0], DEEPSEEK_RULE)
  }
})

test('normalizeRules trims, lowercases, and drops incomplete rules', () => {
  const rules = normalizeRules({
    rules: [
      {
        matchProvider: [' DeepSeek ', ''],
        matchModel: ['DeepSeek-V3', 42],
        excludeModel: ['V4-PRO'],
        file: '  AGENTS.deepseek.md  ',
      },
      { matchProvider: ['x'], file: '   ' },
      { matchProvider: ['x'] },
      null,
    ],
  })

  assert.equal(rules.length, 1)
  assert.deepEqual(rules[0], {
    matchProvider: ['deepseek'],
    matchModel: ['deepseek-v3'],
    excludeModel: ['v4-pro'],
    file: 'AGENTS.deepseek.md',
  })
})

test('matchesRule accepts either a provider or a model hit', () => {
  assert.equal(
    matchesRule(DEEPSEEK_RULE, { provider: 'deepseek-account', model: 'deepseek-flash' }),
    true,
  )
  // Aggregators keep their own provider id while the model name carries "deepseek".
  assert.equal(
    matchesRule(DEEPSEEK_RULE, { provider: 'model-go', model: 'DeepSeek-V3.2' }),
    true,
  )
  assert.equal(
    matchesRule(DEEPSEEK_RULE, { provider: 'openai', model: 'gpt-5' }),
    false,
  )
})

test('matchesRule honors excludeModel and missing selections', () => {
  const rule = { ...DEEPSEEK_RULE, excludeModel: ['v4-pro'] }

  assert.equal(
    matchesRule(rule, { provider: 'deepseek-account', model: 'deepseek-v4-pro' }),
    false,
  )
  assert.equal(matchesRule(rule, undefined), false)
  assert.equal(matchesRule(rule, {}), false)
  assert.equal(matchesRule({ ...DEEPSEEK_RULE, matchProvider: [], matchModel: [] }, { provider: 'deepseek-account', model: 'deepseek-flash' }), false)
})

test('resolveRuleFile resolves home-relative, absolute, and DSH_HOME paths', () => {
  const homeDir = path.join(tmpdir(), 'dsh-home-test')

  assert.equal(
    resolveRuleFile('AGENTS.deepseek.md', homeDir),
    path.join(homeDir, 'AGENTS.deepseek.md'),
  )

  assert.equal(
    resolveRuleFile('~/AGENTS.deepseek.md', homeDir),
    path.join(homedir(), 'AGENTS.deepseek.md'),
  )

  const absolute = path.join(tmpdir(), 'custom', 'AGENTS.deepseek.md')
  assert.equal(resolveRuleFile(absolute, homeDir), absolute)
})

test('resolveHomeDir prefers DSH_HOME and falls back to ~/.dsh', () => {
  const previous = process.env.DSH_HOME
  try {
    process.env.DSH_HOME = path.join(tmpdir(), 'custom-dsh-home')
    assert.equal(resolveHomeDir(), path.join(tmpdir(), 'custom-dsh-home'))

    delete process.env.DSH_HOME
    assert.equal(resolveHomeDir(), path.join(homedir(), '.dsh'))
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previous
  }
})

test('buildSectionText injects the file only for matching selections', () => {
  const homeDir = mkdtempSync(path.join(tmpdir(), 'dsh-model-agents-md-'))
  try {
    writeFileSync(
      path.join(homeDir, 'AGENTS.deepseek.md'),
      '# DeepSeek only\n\nBe precise.\n',
      'utf8',
    )

    const cache = new Map()
    const rules = normalizeRules({})

    assert.equal(
      buildSectionText(rules, { provider: 'deepseek-account', model: 'deepseek-flash' }, cache, homeDir),
      '# DeepSeek only\n\nBe precise.',
    )
    assert.equal(
      buildSectionText(rules, { provider: 'openai', model: 'gpt-5' }, cache, homeDir),
      '',
    )
    assert.equal(buildSectionText(rules, undefined, cache, homeDir), '')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('buildSectionText joins multiple matching files and deduplicates paths', () => {
  const homeDir = mkdtempSync(path.join(tmpdir(), 'dsh-model-agents-md-'))
  try {
    writeFileSync(path.join(homeDir, 'AGENTS.deepseek.md'), 'first', 'utf8')
    writeFileSync(path.join(homeDir, 'AGENTS.deepseek.extra.md'), 'second', 'utf8')

    const rules = normalizeRules({
      rules: [
        { matchProvider: ['deepseek'], file: 'AGENTS.deepseek.md' },
        { matchProvider: ['deepseek'], file: 'AGENTS.deepseek.extra.md' },
        { matchProvider: ['deepseek'], file: 'AGENTS.deepseek.md' },
      ],
    })

    assert.equal(
      buildSectionText(rules, { provider: 'deepseek-account', model: 'deepseek-flash' }, new Map(), homeDir),
      'first\n\nsecond',
    )
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})

test('buildSectionText reloads a changed file and tolerates a missing one', () => {
  const homeDir = mkdtempSync(path.join(tmpdir(), 'dsh-model-agents-md-'))
  try {
    const file = path.join(homeDir, 'AGENTS.deepseek.md')
    writeFileSync(file, 'old', 'utf8')

    const cache = new Map()
    const rules = normalizeRules({})
    const selection = { provider: 'deepseek-account', model: 'deepseek-flash' }

    assert.equal(buildSectionText(rules, selection, cache, homeDir), 'old')

    writeFileSync(file, 'new', 'utf8')
    const next = new Date(statSync(file).mtimeMs + 2000)
    utimesSync(file, next, next)

    assert.equal(buildSectionText(rules, selection, cache, homeDir), 'new')

    rmSync(file)
    assert.equal(buildSectionText(rules, selection, cache, homeDir), '')
  } finally {
    rmSync(homeDir, { recursive: true, force: true })
  }
})
