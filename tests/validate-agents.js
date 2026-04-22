#!/usr/bin/env node
/**
 * Structural validator for the PR Shepherd agent team.
 *
 * Runs with zero dependencies — uses a minimal frontmatter parser
 * tuned to the flat YAML this project actually uses.
 *
 * Usage: node tests/validate-agents.js
 * Exits 0 on pass, 1 on any failure.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const AGENTS_DIR = path.join(ROOT, '.claude', 'agents');
const SETTINGS_PATH = path.join(ROOT, '.claude', 'settings.json');

const VALID_MODELS = ['opus', 'sonnet', 'haiku'];
const VALID_TOOLS = new Set([
  'Read', 'Write', 'Edit', 'Grep', 'Glob', 'Bash',
  'Agent', 'Task', 'TodoWrite', 'WebFetch', 'WebSearch',
  'NotebookEdit', 'SlashCommand',
]);
const REQUIRED_FIELDS = ['name', 'description'];

const EXPECTED_TEAM_NAME = 'pr-shepherd';
const EXPECTED_LEAD = 'pr-shepherd';
const EXPECTED_TEAMMATES = ['code-auditor', 'test-scout', 'changelog-scribe', 'doc-sync'];

function parseFrontmatter(content) {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
  if (!match) return null;
  const [, yamlText, body] = match;
  const fm = {};
  for (const raw of yamlText.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) continue;
    const [, key, rawValue] = m;
    let value = rawValue.trim();
    if (value === 'true') value = true;
    else if (value === 'false') value = false;
    else if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    else if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
    fm[key] = value;
  }
  return { frontmatter: fm, body };
}

let pass = 0, fail = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    console.log(`\x1b[32m✓\x1b[0m ${name}`);
    pass++;
  } catch (e) {
    console.error(`\x1b[31m✗\x1b[0m ${name}\n  ${e.message}`);
    failures.push({ name, error: e.message });
    fail++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// -----------------------------------------------------------
// settings.json
// -----------------------------------------------------------

console.log('\n── settings.json ─────────────────────────────────────');

let settings;
test('settings.json parses as valid JSON', () => {
  const raw = fs.readFileSync(SETTINGS_PATH, 'utf8');
  settings = JSON.parse(raw);
});

test('settings.permissions.allow is an array', () => {
  assert(Array.isArray(settings?.permissions?.allow), 'missing or not an array');
  assert(settings.permissions.allow.length > 0, 'allow list is empty');
});

test('settings.permissions.deny is an array with destructive commands blocked', () => {
  assert(Array.isArray(settings?.permissions?.deny), 'missing or not an array');
  const denyStr = settings.permissions.deny.join(' ');
  assert(/push/i.test(denyStr), 'git push should be denied');
  assert(/merge/i.test(denyStr), 'gh pr merge should be denied');
});

test('settings.agents.enabled is true', () => {
  assert(settings?.agents?.enabled === true, 'agent teams flag must be true');
});

// -----------------------------------------------------------
// Agent files
// -----------------------------------------------------------

console.log('\n── Agent files ───────────────────────────────────────');

const agentFiles = fs.readdirSync(AGENTS_DIR)
  .filter(f => f.endsWith('.md'))
  .map(f => path.join(AGENTS_DIR, f));

test(`found ${EXPECTED_TEAMMATES.length + 1} agent files`, () => {
  assert(agentFiles.length === EXPECTED_TEAMMATES.length + 1,
    `expected ${EXPECTED_TEAMMATES.length + 1}, got ${agentFiles.length}`);
});

const parsed = {};
for (const file of agentFiles) {
  const base = path.basename(file, '.md');
  test(`${base}.md has valid frontmatter`, () => {
    const raw = fs.readFileSync(file, 'utf8');
    const result = parseFrontmatter(raw);
    assert(result, 'no frontmatter block found (must start with ---)');
    parsed[base] = result;
  });
}

for (const [base, result] of Object.entries(parsed)) {
  const { frontmatter: fm, body } = result;

  test(`${base}: required fields present`, () => {
    for (const field of REQUIRED_FIELDS) {
      assert(fm[field], `missing required field: ${field}`);
    }
  });

  test(`${base}: name matches filename`, () => {
    assert(fm.name === base, `name="${fm.name}" does not match filename "${base}"`);
  });

  test(`${base}: model is valid`, () => {
    if (fm.model) {
      assert(VALID_MODELS.includes(fm.model),
        `model="${fm.model}" must be one of: ${VALID_MODELS.join(', ')}`);
    }
  });

  test(`${base}: all declared tools are valid`, () => {
    if (!fm.tools) return; // omitted = all tools, valid
    const tools = fm.tools.split(',').map(t => t.trim()).filter(Boolean);
    assert(tools.length > 0, 'tools field present but empty');
    for (const t of tools) {
      assert(VALID_TOOLS.has(t), `unknown tool: "${t}"`);
    }
  });

  test(`${base}: team_name set to "${EXPECTED_TEAM_NAME}"`, () => {
    assert(fm.team_name === EXPECTED_TEAM_NAME,
      `team_name="${fm.team_name}" (expected "${EXPECTED_TEAM_NAME}")`);
  });

  test(`${base}: system prompt body is substantial`, () => {
    const stripped = body.trim();
    assert(stripped.length >= 300,
      `body is ${stripped.length} chars; fresh-context agents need detailed prompts`);
  });

  test(`${base}: output contract is defined`, () => {
    assert(/## Output/i.test(body) || /## output/i.test(body),
      'body should declare an ## Output section — enforces strict format');
  });
}

// -----------------------------------------------------------
// Team composition
// -----------------------------------------------------------

console.log('\n── Team composition ──────────────────────────────────');

test(`lead agent "${EXPECTED_LEAD}" exists`, () => {
  assert(parsed[EXPECTED_LEAD], `missing lead: ${EXPECTED_LEAD}.md`);
});

test(`lead has Agent tool (can delegate)`, () => {
  const leadTools = parsed[EXPECTED_LEAD]?.frontmatter?.tools || '';
  assert(/\bAgent\b/.test(leadTools),
    'lead agent must include "Agent" in its tools list to spawn teammates');
});

for (const teammate of EXPECTED_TEAMMATES) {
  test(`teammate "${teammate}" exists`, () => {
    assert(parsed[teammate], `missing teammate: ${teammate}.md`);
  });
}

test('no duplicate agent names', () => {
  const names = Object.values(parsed).map(p => p.frontmatter.name);
  const unique = new Set(names);
  assert(names.length === unique.size,
    `duplicates detected: ${names.filter((n, i) => names.indexOf(n) !== i).join(', ')}`);
});

test('teammates have narrower tool sets than lead', () => {
  const leadCount = (parsed[EXPECTED_LEAD]?.frontmatter?.tools || '').split(',').length;
  for (const teammate of EXPECTED_TEAMMATES) {
    const tmTools = parsed[teammate]?.frontmatter?.tools || '';
    const tmCount = tmTools.split(',').length;
    assert(tmCount <= leadCount,
      `${teammate} has ${tmCount} tools; lead has ${leadCount} — teammates should be equally or more constrained`);
    assert(!/\bAgent\b/.test(tmTools),
      `${teammate} should not have the Agent tool — only the lead delegates`);
  }
});

// -----------------------------------------------------------
// Summary
// -----------------------------------------------------------

console.log('\n──────────────────────────────────────────────────────');
console.log(`${pass} passed, ${fail} failed`);
if (fail > 0) {
  console.log('\nFailures:');
  for (const f of failures) console.log(`  • ${f.name}: ${f.error}`);
  process.exit(1);
}
console.log('\x1b[32mAll checks passed.\x1b[0m');
process.exit(0);
