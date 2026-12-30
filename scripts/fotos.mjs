// Baixa e recorta as fotos que faltam em public/fotos. Quem fica sem foto aparece com as iniciais.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { abrirZip } from './zip-remoto.mjs';

const [L, A] = [120, 150]; // tamanho final, em pixels

export const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');

async function gravar(bruta, destino, corte) {
  let img = sharp(bruta).rotate();
  if (corte) {
    const { width: w, height: h } = await sharp(bruta).metadata();
    const [cx, cy, l] = corte;
    const lw = Math.min(w, h * L / A, l * w);
    const lh = lw * A / L;
    const dentro = (v, max) => Math.round(Math.max(0, Math.min(max, v)));
    img = img.extract({ left: dentro(cx * w - lw / 2, w - lw), top: dentro(cy * h - lh / 2, h - lh), width: Math.floor(lw), height: Math.floor(lh) });
  }
  await writeFile(destino, await img.resize(L, A, { fit: 'cover', position: 'top' }).webp({ quality: 74 }).toBuffer());
}

async function emParalelo(lista, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < lista.length) await fn(lista[i++]); }));
}

// pedidos: Map de "fotos/..." para { ano, uf, sq } (TSE) ou { url, corte }
export async function baixarFotos(pedidos) {
  await mkdir('public/fotos/tse', { recursive: true });
  await mkdir('public/fotos/oficiais', { recursive: true });
  const faltam = [...pedidos].filter(([arq]) => !existsSync(`public/${arq}`));
  const falhas = [];
  const tentar = async (arq, fn) => { try { await fn(); } catch (e) { falhas.push(`${arq}: ${e.message}`); } };

  await emParalelo(faltam.filter(([, p]) => p.url), 4, ([arq, p]) => tentar(arq, async () => {
    const r = await fetch(p.url, { headers: { 'User-Agent': 'mapa-educacional/1.0' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    await gravar(Buffer.from(await r.arrayBuffer()), `public/${arq}`, p.corte);
  }));

  const pacotes = Map.groupBy(faltam.filter(([, p]) => p.sq), ([, p]) => `${p.ano}/${p.uf}`);
  await emParalelo([...pacotes], 5, async ([chave, itens]) => {
    const [ano, uf] = chave.split('/');
    let zip;
    try {
      zip = await abrirZip(`https://cdn.tse.jus.br/estatistica/sead/eleicoes/eleicoes${ano}/fotos/foto_cand${ano}_${uf}_div.zip`);
    } catch (e) { falhas.push(`${chave}: ${e.message}`); return; }
    const porSq = new Map(zip.nomes.map((n) => [n.match(/(\d+)_div\.jpe?g$/i)?.[1], n]));
    await emParalelo(itens, 4, ([arq, p]) => tentar(arq, async () => {
      const nome = porSq.get(p.sq);
      if (!nome) throw new Error('sem foto no pacote do TSE');
      await gravar(await zip.ler(nome), `public/${arq}`);
    }));
  });
  return { baixadas: faltam.length - falhas.length, falhas };
}
