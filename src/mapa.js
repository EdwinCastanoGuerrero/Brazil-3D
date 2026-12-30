import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';

const VERDE = new THREE.Color('#069a3b');
const VERDE_HOVER = new THREE.Color('#22b858');
const VERDE_FUNDO = new THREE.Color('#4f9d6b');
const AMARELO = new THREE.Color('#ffcf1f');
const VISTA = { alvo: new THREE.Vector3(0, 0, 0.3), desvio: new THREE.Vector3(-2.6, 11.2, 9.6) };
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dur = (s) => (calmo ? 0 : s);

export async function criarMapa({ cena: el, rotulos: elRotulos, aoEscolher }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  el.append(renderer.domElement);

  const cena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.28;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const controles = new OrbitControls(camera, renderer.domElement);
  Object.assign(controles, { enableDamping: true, enablePan: false, minDistance: 5, maxDistance: 34, minPolarAngle: 0.15, maxPolarAngle: 1.25 });

  const sol = new THREE.DirectionalLight('#ffffff', 1.9);
  sol.position.set(5, 10, -4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.radius = 5;
  sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  cena.add(sol, new THREE.HemisphereLight('#ffffff', '#b9d6c4', 0.45));

  const chao = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#0d2a1b', opacity: 0.2 }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  cena.add(chao);

  const { scene } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/brasil.glb`);
  const brasil = scene.getObjectByName('Brasil');
  const estados = new Map();
  for (const malha of brasil.children) {
    malha.material = malha.material.clone();
    malha.material.color.copy(VERDE);
    malha.castShadow = malha.receiveShadow = true;
    const { uf, rotulo, folga } = malha.userData;
    const span = document.createElement('span');
    span.textContent = uf;
    elRotulos.append(span);
    estados.set(uf, { malha, span, folga, ancora: new THREE.Vector3(...rotulo) });
  }
  cena.add(brasil);

  let escolhido = 'BR';
  let sobre = null;

  function pintar() {
    for (const [uf, { malha, span }] of estados) {
      const ativo = uf === escolhido;
      const cor = ativo ? AMARELO : uf === sobre ? VERDE_HOVER : escolhido === 'BR' ? VERDE : VERDE_FUNDO;
      gsap.to(malha.material.color, { r: cor.r, g: cor.g, b: cor.b, duration: dur(0.35), overwrite: true });
      gsap.to(malha.position, { y: ativo ? 0.45 : uf === sobre ? 0.14 : 0, duration: dur(ativo ? 0.7 : 0.35), ease: ativo ? 'back.out(1.6)' : 'power2.out', overwrite: true });
      span.classList.toggle('ativo', ativo);
    }
  }

  // Em telas largas o painel cobre a direita; em telas estreitas, a parte de baixo.
  let distancia = 1;
  function medir() {
    const [w, h] = [innerWidth, innerHeight];
    const estreito = w <= 760;
    const painel = document.getElementById('painel').getBoundingClientRect();
    const livreW = estreito ? w : w - painel.width;
    const faixa = matchMedia('(max-width: 1180px), (max-height: 720px)').matches; // cartões embaixo do mapa
    const livreH = estreito ? painel.top - 50 : h - (faixa ? 90 : 0);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    const folga = faixa ? 0 : Math.min(90, livreW * 0.08); // os cartões ocupam o canto esquerdo
    camera.setViewOffset(w, h, (w - livreW) / 2 - folga, (h - livreH) / 2 + (faixa ? 0 : h * 0.03), w, h);
    camera.updateProjectionMatrix();
    // Distância para caber ~11,5 unidades na área livre.
    const tan = Math.tan((camera.fov * Math.PI) / 360) * 2;
    distancia = Math.max((11.6 * h) / (livreW * tan), (10.6 * h) / (livreH * tan));
    controles.maxDistance = distancia * 1.4;
  }

  function enquadrar(uf, segundos = 1.3) {
    const e = estados.get(uf);
    const alvo = e ? e.malha.geometry.boundingBox.getCenter(new THREE.Vector3()) : VISTA.alvo.clone();
    let d = distancia;
    if (e) {
      const t = e.malha.geometry.boundingBox.getSize(new THREE.Vector3());
      d = distancia * THREE.MathUtils.clamp(Math.max(t.x, t.z) / 6.5, 0.36, 0.72);
    }
    const pos = alvo.clone().add(VISTA.desvio.clone().setLength(d));
    controles.enabled = false;
    gsap.to(controles.target, { x: alvo.x, y: alvo.y, z: alvo.z, duration: dur(segundos), ease: 'power3.inOut', overwrite: true });
    gsap.to(camera.position, {
      x: pos.x, y: pos.y, z: pos.z, duration: dur(segundos), ease: 'power3.inOut', overwrite: true,
      onComplete: () => { controles.enabled = true; },
    });
  }

  function escolher(uf) {
    escolhido = uf;
    pintar();
    enquadrar(uf);
  }

  // Clique e passagem do mouse
  const raio = new THREE.Raycaster();
  const ponto = new THREE.Vector2();
  function sob(ev) {
    ponto.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    raio.setFromCamera(ponto, camera);
    return raio.intersectObjects(brasil.children, false)[0]?.object.userData.uf ?? null;
  }
  const tela = renderer.domElement;
  let inicio = null;
  tela.addEventListener('pointerdown', (ev) => { inicio = [ev.clientX, ev.clientY]; });
  tela.addEventListener('pointerup', (ev) => {
    if (!inicio || Math.hypot(ev.clientX - inicio[0], ev.clientY - inicio[1]) > 6) return;
    const uf = sob(ev);
    if (uf) aoEscolher(uf);
  });
  function focar(uf) {
    if (uf === sobre) return;
    sobre = uf;
    tela.style.cursor = uf ? 'pointer' : 'grab';
    pintar();
  }
  tela.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && !ev.buttons) focar(sob(ev)); });
  tela.addEventListener('pointerleave', () => focar(null));

  // Siglas: estados pequenos demais no zoom atual ficam sem sigla até aproximar.
  const v = new THREE.Vector3();
  function posicionarRotulos() {
    const pxPorUnidade = innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(controles.target));
    for (const [uf, { malha, span, ancora, folga }] of estados) {
      v.copy(ancora);
      v.y += malha.position.y;
      v.project(camera);
      const visivel = v.z < 1 && (folga * pxPorUnidade > 9 || uf === escolhido || uf === sobre);
      span.style.opacity = visivel ? 1 : 0;
      span.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px) translate(-50%, -50%)`;
    }
  }

  for (const { malha } of estados.values()) malha.geometry.computeBoundingBox();
  medir();
  camera.position.copy(VISTA.alvo).add(VISTA.desvio.clone().setLength(distancia));
  controles.target.copy(VISTA.alvo);
  addEventListener('resize', () => { medir(); enquadrar(escolhido, 0); });

  renderer.setAnimationLoop(() => {
    controles.update();
    posicionarRotulos();
    renderer.render(cena, camera);
  });

  // Entrada: os estados sobem do norte para o sul.
  if (!calmo) {
    const ordem = [...estados.values()].sort((a, b) => a.ancora.z - b.ancora.z).map((e) => e.malha);
    gsap.from(ordem.map((m) => m.scale), { y: 0.02, duration: 0.9, ease: 'back.out(1.4)', stagger: 0.035 });
  }
  return { escolher };
}
