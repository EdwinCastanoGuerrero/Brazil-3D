// Lê arquivos avulsos de um .zip remoto com requisições parciais, sem baixar o pacote inteiro.
import { inflateRawSync } from 'node:zlib';

async function faixa(url, ini, fim) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { Range: `bytes=${ini}-${fim}` }, signal: AbortSignal.timeout(20000) });
      if (r.status === 206) return Buffer.from(await r.arrayBuffer());
      throw new Error(`HTTP ${r.status}`);
    } catch (e) {
      if (i === 3) throw e;
      await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
    }
  }
}
export async function abrirZip(url) {
  const cab = await fetch(url, { method: 'HEAD' });
  if (!cab.ok) throw new Error(`HTTP ${cab.status} em ${url}`);
  const tam = Number(cab.headers.get('content-length'));
  const cauda = await faixa(url, Math.max(0, tam - 65557), tam - 1);
  const f = cauda.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  const [n, tamDir, posDir] = [cauda.readUInt16LE(f + 10), cauda.readUInt32LE(f + 12), cauda.readUInt32LE(f + 16)];
  const dir = await faixa(url, posDir, posDir + tamDir - 1);
  const itens = new Map();
  for (let i = 0, p = 0; i < n; i++) {
    const [ln, le, lc] = [dir.readUInt16LE(p + 28), dir.readUInt16LE(p + 30), dir.readUInt16LE(p + 32)];
    itens.set(dir.toString('utf8', p + 46, p + 46 + ln), { metodo: dir.readUInt16LE(p + 10), tam: dir.readUInt32LE(p + 20), pos: dir.readUInt32LE(p + 42) });
    p += 46 + ln + le + lc;
  }
  return {
    nomes: [...itens.keys()],
    async ler(nome) {
      const { metodo, tam: t, pos } = itens.get(nome);
      const b = await faixa(url, pos, Math.min(tam - 1, pos + 30 + nome.length + 512 + t));
      const ini = 30 + b.readUInt16LE(26) + b.readUInt16LE(28);
      const d = b.subarray(ini, ini + t);
      return metodo === 8 ? inflateRawSync(d) : d;
    },
  };
}
