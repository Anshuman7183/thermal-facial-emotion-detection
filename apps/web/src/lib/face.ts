/**
 * The face in the home page demo, built only from ellipses and soft spots.
 * It is not a person, a photo or an AI-made picture.
 *
 * x and y are metres from the middle of the face. y grows downwards.
 * Each function returns a value from 0 (cool or dark) to 1 (warm or bright).
 */

type Shade = (x: number, y: number) => number

/** 1 in the middle of a soft spot, fading to 0 around it. */
function spot(x: number, y: number, cx: number, cy: number, rx: number, ry: number) {
  return Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2)
}

/** 1 inside an ellipse and 0 outside, with a slightly soft edge. */
function ellipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number) {
  const edge = Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2)
  return Math.min(1, Math.max(0, (1.04 - edge) / 0.08))
}

function mix(from: number, to: number, amount: number) {
  return from + (to - from) * amount
}

interface Tones {
  room: number
  clothes: number
  neck: number
  hair: number
  ears: number
  skin: Shade
}

function drawFace(tones: Tones): Shade {
  return (x, y) => {
    const side = Math.abs(x) // The face is the same on both sides.
    let value = tones.room
    value = mix(value, tones.neck, ellipse(side, y, 0, 0.1, 0.043, 0.07))
    value = mix(value, tones.clothes, ellipse(side, y, 0, 0.212, 0.2, 0.09))
    value = mix(value, tones.hair, ellipse(side, y, 0, -0.03, 0.072, 0.084))
    value = mix(value, tones.ears, ellipse(side, y, 0.068, 0.004, 0.0075, 0.02))

    // The jaw gets narrower towards the chin, and the skin stops at a curved hairline.
    const halfWidth = 0.066 - 3.2 * Math.max(0, y - 0.01) ** 2
    const hairline = -0.07 + 5 * Math.max(0, side - 0.012) ** 2 + 90 * Math.max(0, side - 0.03) ** 3
    const belowHairline = Math.min(1, Math.max(0, (y - hairline) / 0.005))
    const covered = ellipse(side, y, 0, 0, halfWidth, 0.1) * belowHairline
    return covered === 0 ? value : mix(value, tones.skin(side, y), covered)
  }
}

/** Warm eye corners and forehead, cooler nose and hair. */
export const heat: Shade = drawFace({
  room: 0,
  clothes: 0.2,
  neck: 0.62,
  hair: 0.3,
  ears: 0.46,
  skin: (side, y) =>
    0.66 +
    0.14 * spot(side, y, 0, -0.044, 0.042, 0.02) +
    0.34 * spot(side, y, 0.016, -0.006, 0.0075, 0.0065) +
    0.08 * spot(side, y, 0.03, -0.007, 0.012, 0.007) -
    0.17 * spot(side, y, 0.03, -0.021, 0.014, 0.0035) -
    0.12 * spot(side, y, 0, 0.012, 0.006, 0.014) -
    0.24 * spot(side, y, 0, 0.028, 0.011, 0.009) -
    0.11 * spot(side, y, 0.04, 0.03, 0.017, 0.016) +
    0.16 * spot(side, y, 0, 0.055, 0.019, 0.0045) -
    0.1 * spot(side, y, 0, 0.083, 0.018, 0.01),
})

/** The same shapes as a normal camera would see them: by light, not by heat. */
export const light: Shade = drawFace({
  room: 0.12,
  clothes: 0.3,
  neck: 0.48,
  hair: 0.03,
  ears: 0.55,
  skin: (side, y) =>
    0.72 +
    0.1 * spot(side, y, 0, -0.044, 0.042, 0.02) +
    0.1 * spot(side, y, 0, 0.012, 0.005, 0.02) +
    0.16 * spot(side, y, 0.03, -0.006, 0.011, 0.005) -
    0.85 * spot(side, y, 0.03, -0.006, 0.0048, 0.0048) -
    0.55 * spot(side, y, 0.03, -0.021, 0.014, 0.0032) -
    0.3 * spot(side, y, 0.007, 0.034, 0.005, 0.003) -
    0.1 * spot(side, y, 0.045, 0.03, 0.014, 0.022) -
    0.36 * spot(side, y, 0, 0.056, 0.02, 0.0032),
})

/** The thermal colour scale, from cool to warm. */
const THERMAL_STOPS = [
  [0x15, 0x0a, 0x33],
  [0x5b, 0x13, 0x86],
  [0xb8, 0x1a, 0x73],
  [0xf0, 0x67, 0x2f],
  [0xfb, 0xa8, 0x3c],
  [0xfd, 0xf0, 0xa8],
] as const

type Colour = readonly [number, number, number]

export function thermalColour(value: number): Colour {
  const place = Math.min(1, Math.max(0, value)) * (THERMAL_STOPS.length - 1)
  const index = Math.min(Math.floor(place), THERMAL_STOPS.length - 2)
  const from = THERMAL_STOPS[index] ?? THERMAL_STOPS[0]
  const to = THERMAL_STOPS[index + 1] ?? from
  const amount = place - index
  return [mix(from[0], to[0], amount), mix(from[1], to[1], amount), mix(from[2], to[2], amount)]
}

export function greyColour(value: number): Colour {
  const grey = 18 + 222 * Math.min(1, Math.max(0, value))
  return [grey, grey, grey]
}

/** The scale as a CSS gradient, for the legend under the picture. */
export const THERMAL_GRADIENT = `linear-gradient(to right, ${THERMAL_STOPS.map(
  ([r, g, b]) => `rgb(${String(r)} ${String(g)} ${String(b)})`,
).join(', ')})`
