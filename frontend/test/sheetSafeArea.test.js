import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// The Android app is edge-to-edge, so a modal <dialog> spans the status bar
// and the navigation bar. Every sheet must be placed and sized from the safe
// area on all four sides, or its last line slides under the navigation bar.
const css = readFileSync(new URL('../src/App.css', import.meta.url), 'utf8')

function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))
  assert.ok(match, `${selector} rule exists`)
  return match[1]
}

function decl(body, prop) {
  const match = body.match(new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*([^;]+);`))
  return match?.[1].trim()
}

test('the sheet keeps clear of every safe-area inset', () => {
  const sheet = rule('.sheet')
  for (const side of ['top', 'right', 'bottom', 'left']) {
    assert.match(
      decl(sheet, `--sheet-${side}`) ?? '',
      new RegExp(`env\\(safe-area-inset-${side}`),
      `--sheet-${side} adds env(safe-area-inset-${side})`,
    )
  }
  assert.equal(
    decl(sheet, 'inset'),
    'var(--sheet-top) var(--sheet-right) var(--sheet-bottom) var(--sheet-left)',
    'the dialog is positioned inside the safe area, not the whole viewport',
  )
  assert.equal(decl(sheet, 'margin'), 'auto')
  assert.equal(decl(sheet, 'max-height'), 'calc(100% - var(--sheet-top) - var(--sheet-bottom))')
  assert.match(decl(sheet, 'width') ?? '', /calc\(100% - var\(--sheet-left\) - var\(--sheet-right\)\)/)
  assert.equal(decl(sheet, 'max-width'), 'none', 'the UA max-width cannot push the sheet off centre')
})

test('sheet variants only change the target width', () => {
  for (const [selector, width] of [
    ['.sheet--info', '600px'],
    ['.sheet--license', '680px'],
    ['.sheet--report', '440px'],
  ]) {
    const body = rule(selector)
    assert.equal(decl(body, '--sheet-w'), width)
    for (const prop of ['width', 'max-width', 'max-height', 'inset', 'margin']) {
      assert.equal(decl(body, prop), undefined, `${selector} does not override ${prop}`)
    }
  }
})
