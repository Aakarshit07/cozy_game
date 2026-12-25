type Shot = { eye: [number, number, number]; aim: [number, number, number] }
const mix = (a: number, b: number, k: number) => a + (b - a) * k

export const FILMS = {
  flight: (k: number): Shot => ({ eye: [mix(-6, -1.9, k ** 0.8), mix(10, 1.75, k), mix(22, 3.9, k)], aim: [-2.1, mix(2.4, 1.5, k), 0] }),
  parting: (k: number): Shot => ({ eye: [mix(-4, -6, k), mix(5.5, 9, k), mix(17, 22, k)], aim: [0, 1.6, 0] }),
  sunrise: (k: number): Shot => ({ eye: [mix(-3.5, -6, k), mix(3, 6, k), mix(13, 17, k)], aim: [0, 2, 0] }),
}
