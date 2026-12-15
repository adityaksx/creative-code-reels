import gsap from 'gsap'

const initial = { uGrow: 0.12, uAssemble: 0, uBudScale: 0.29, uBloom: 0, uLeaf: 0, uLeafOpen: 0, uSway: 0 }

export function createGrowthTimeline(uniforms) {
  for (const [key, value] of Object.entries(initial)) uniforms[key].value = value
  return gsap.timeline({ defaults: { ease: 'sine.inOut', lazy: false } })
    .to(uniforms.uGrow, { value: 1, duration: 2.8 }, 0)
    .to(uniforms.uBudScale, { value: 1, duration: 2.8 }, 0)
    .to(uniforms.uAssemble, { value: 1, duration: 4.9, ease: 'none' }, 0)
    .to(uniforms.uLeaf, { value: 1, duration: 1.9 }, 0.6)
    .to(uniforms.uLeafOpen, { value: 1, duration: 1.9 }, 1.25)
    .to(uniforms.uBloom, { value: 1, duration: 3.8 }, 1.8)
    .to(uniforms.uSway, { value: 1, duration: 0.7 }, 4.9)
}
