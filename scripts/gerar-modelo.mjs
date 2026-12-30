// Gera public/models/brasil.glb a partir da malha aberta de estados do IBGE.
// Uso: npm run modelo
import { readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { topology } from 'topojson-server';
import { feature } from 'topojson-client';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import polylabel from 'polylabel';

// O GLTFExporter usa FileReader, que não existe no Node.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => { this.result = b; this.onloadend?.(); });
  }
};

const LARGURA = 10; // largura do Brasil continental, em unidades da cena
const ESPESSURA = 0.62;
const CHANFRO = 0.026;
const DETALHE = 0.25; // fração dos pontos da malha que é mantida

const geo = JSON.parse(await readFile('data/geo/br-uf.geojson', 'utf8'));
const estados = JSON.parse(await readFile('data/geo/estados.json', 'utf8'));
const porCodigo = new Map(estados.map((e) => [String(e.id), e]));

// Simplifica preservando as divisas compartilhadas (sem frestas entre vizinhos).
let topo = presimplify(topology({ uf: geo }));
topo = simplify(topo, quantile(topo, DETALHE));
const simples = feature(topo, topo.objects.uf);

// Projeção azimutal equivalente de Lambert: mantém a proporção das áreas.
const rad = Math.PI / 180;
const [lon0, lat0] = [-54 * rad, -14 * rad];
const projetar = ([lon, lat]) => {
  const l = lon * rad - lon0, f = lat * rad;
  const k = Math.sqrt(2 / (1 + Math.sin(lat0) * Math.sin(f) + Math.cos(lat0) * Math.cos(f) * Math.cos(l)));
  return [
    k * Math.cos(f) * Math.sin(l),
    k * (Math.cos(lat0) * Math.sin(f) - Math.sin(lat0) * Math.cos(f) * Math.cos(l)),
  ];
};
const area = (anel) => Math.abs(THREE.ShapeUtils.area(anel.map(([x, y]) => ({ x, y }))));

const formas = simples.features.map((f) => {
  const g = f.geometry;
  const poligonos = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
    .map((p) => p.map((anel) => anel.slice(0, -1).map(projetar)))
    .sort((a, b) => area(b[0]) - area(a[0]));
  return { info: porCodigo.get(f.properties.codarea), poligonos };
});

// Enquadra pelo continente (Fernando de Noronha fica de fora do cálculo).
const pts = formas.flatMap((f) => f.poligonos[0][0]);
const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
const lim = (v) => v.reduce(([a, b], n) => [Math.min(a, n), Math.max(b, n)], [Infinity, -Infinity]);
const [x0, x1] = lim(xs), [y0, y1] = lim(ys);
const escala = LARGURA / (x1 - x0);
const centrar = ([x, y]) => [(x - (x0 + x1) / 2) * escala, (y - (y0 + y1) / 2) * escala];

const raiz = new THREE.Group();
raiz.name = 'Brasil';
raiz.userData = {
  fonte: 'IBGE, API de Malhas v3',
  projecao: 'Lambert azimutal equivalente (-54, -14)',
  escala, centro: [(x0 + x1) / 2, (y0 + y1) / 2], // para desenhar paralelos e meridianos na mesma projeção
};
const material = new THREE.MeshStandardMaterial({ name: 'Estado', color: 0x12a84a, roughness: 0.5, metalness: 0 });

for (const { info, poligonos } of formas) {
  const proj = poligonos.map((p) => p.map((a) => a.map(centrar)));
  const shapes = proj.map(([fora, ...furos]) => {
    const s = new THREE.Shape(fora.map(([x, y]) => new THREE.Vector2(x, y)));
    s.holes = furos.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    return s;
  });
  let g = new THREE.ExtrudeGeometry(shapes, {
    depth: ESPESSURA - CHANFRO * 2,
    bevelEnabled: true,
    bevelThickness: CHANFRO,
    bevelSize: CHANFRO,
    bevelOffset: -CHANFRO, // para dentro: cria o sulco entre os estados
    bevelSegments: 1,
  });
  g.translate(0, 0, CHANFRO);
  g.rotateX(-Math.PI / 2); // Y para cima, norte em -Z
  g.clearGroups();
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);

  const p = polylabel([[...proj[0][0], proj[0][0][0]]], 0.01);
  const malha = new THREE.Mesh(g, material);
  malha.name = info.sigla;
  malha.userData = {
    uf: info.sigla,
    nome: info.nome,
    regiao: info.regiao.nome,
    codigoIbge: info.id,
    rotulo: [p[0], ESPESSURA, -p[1]],
    folga: p.distance,
  };
  raiz.add(malha);
}

const glb = await new GLTFExporter().parseAsync(raiz, { binary: true });
await writeFile('public/models/brasil.glb', Buffer.from(glb));
console.log(`brasil.glb: ${raiz.children.length} estados, ${(glb.byteLength / 1024).toFixed(0)} KB`);
