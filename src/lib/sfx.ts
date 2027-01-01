// Tiny synthesized sound effects (no audio files needed).

let ctx: AudioContext | null = null

function tone(freqs: number[], dur = 0.12, type: OscillatorType = 'sine', gap = 0.09, vol = 0.18) {
  try {
    ctx ??= new AudioContext()
    const t0 = ctx.currentTime
    freqs.forEach((f, i) => {
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.type = type
      osc.frequency.value = f
      const start = t0 + i * gap
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(vol, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(start)
      osc.stop(start + dur + 0.02)
    })
  } catch {
    /* audio not available */
  }
}

export const sfx = {
  correct: () => tone([660, 880], 0.16, 'triangle'),
  wrong: () => tone([220, 175], 0.2, 'square', 0.12, 0.08),
  flip: () => tone([520], 0.06, 'triangle', 0, 0.08),
  combo: () => tone([784, 988, 1175], 0.12, 'triangle', 0.07, 0.14),
  finish: () => tone([523, 659, 784, 1047], 0.22, 'triangle', 0.11),
}
