// Autoteste da conta de núcleos: `npx tsx src/telas/shaders.test.ts`. Os números vêm do log de uma partida real.
import { workers } from './shaders'

const GIB = 2 ** 30
const eq = (got: unknown, want: unknown, what: string) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`)
}
// Ryzen 5 5500 (12 threads), 16 GB, RX 7600, 3,4 GB livres: o log disse workers=2.
eq(workers(12, 16 * GIB, 3413 * 2 ** 20, true), { now: 2, best: 6 }, '16 GB com 3,4 GB livres')
eq(workers(12, 16 * GIB, 10 * GIB, true), { now: 6, best: 6 }, '16 GB com 10 GB livres')
eq(workers(16, 32 * GIB, 30 * GIB, true), { now: 8, best: 8 }, 'placa AMD fica em 8')
eq(workers(4, 8 * GIB, 0, false), { now: 2, best: 3 }, 'nunca menos de 2')
console.log('ok')
