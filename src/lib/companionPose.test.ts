import { expect, it } from 'vitest'
import { catPoseFor } from './companion'

it('貓咪姿勢跟著時間和今天練了多少變化', () => {
  expect([catPoseFor(0, 8), catPoseFor(0, 15), catPoseFor(3, 15), catPoseFor(25, 15), catPoseFor(25, 23), catPoseFor(0, 3)])
    .toEqual(['stretch', 'sit', 'wave', 'yarn', 'loaf', 'loaf'])
})
