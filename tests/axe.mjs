import assert from 'node:assert/strict'

export async function checkAccessibility(page, name) {
  if (!(await page.evaluate(() => !!window.axe)))
    await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
  const violations = await page.evaluate(async () => {
    const { violations } = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    })
    return violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])
  })
  console.log(name, JSON.stringify(violations).slice(0, 1500))
  assert.deepEqual(violations, [], name)
}
