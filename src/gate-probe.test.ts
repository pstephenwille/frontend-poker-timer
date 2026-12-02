import { expect, test } from 'vitest'

test('fails on purpose to prove the PR gate catches a failing test', () => {
  expect(1 + 1).toBe(3)
})
