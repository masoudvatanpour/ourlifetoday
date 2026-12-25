/** Renaissance jewel-merchant table for Splendor. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GEMS, GOLD } from './cards.js';
import { canAfford, prestigeOf } from './engine.js';
import { map, renderer } from '../../arcade/art.js';

const GEM_HEX = {
  diamond: '#f4f7ff',
  sapphire: '#2f6dff',
  emerald: '#1fbf78',
  ruby: '#e23b4a',
  onyx: '#2a2d36',
  gold: '#e6c15a',
};
const GEM_NUM = {
  diamond: 0xf4f7ff,
  sapphire: 0x2f6dff,
  emerald: 0x1fbf78,
  ruby: 0xe23b4a,
  onyx: 0x2a2d36,
  gold: 0xe6c15a,
};

function gemPath(ctx, gem, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  if (gem === 'diamond') {
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.72, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.72, 0);
  } else if (gem === 'sapphire') {
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.78, -s * 0.2);
    ctx.lineTo(s * 0.5, s);
    ctx.lineTo(-s * 0.5, s);
    ctx.lineTo(-s * 0.78, -s * 0.2);
  } else if (gem === 'emerald') {
    ctx.rect(-s * 0.62, -s * 0.62, s * 1.24, s * 1.24);
  } else if (gem === 'ruby') {
    ctx.moveTo(0, -s);
    ctx.lineTo(s, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s, 0);
  } else if (gem === 'onyx') {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * s, Math.sin(a) * s);
    }
  } else {
    ctx.arc(0, 0, s * 0.78, 0, Math.PI * 2);
  }
  ctx.closePath();
  ctx.restore();
}

function paintGem(ctx, gem, x, y, s) {
  gemPath(ctx, gem, x, y, s);
  ctx.fillStyle = GEM_HEX[gem];
  ctx.fill();
  ctx.lineWidth = Math.max(2, s * 0.12);
  ctx.strokeStyle = gem === 'diamond' ? '#9aa6c2' : '#1a120c';
  ctx.stroke();
  ctx.fillStyle = '#ffffffaa';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.18, y - s * 0.22, s * 0.18, s * 0.1, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function cardTexture(card, faceUp = true) {
  return map(512, 720, (ctx, w, h) => {
    if (!faceUp || !card || card.hidden) {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#3a2418');
      g.addColorStop(1, '#1b100c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c9a36a';
      ctx.lineWidth = 18;
      ctx.strokeRect(22, 22, w - 44, h - 44);
      ctx.fillStyle = '#e8c98a';
      ctx.font = '700 54px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('SPLENDOR', w / 2, h / 2);
      ctx.font = '500 28px Georgia, serif';
      ctx.fillText(card?.tier ? 'TIER ' + card.tier : 'RESERVED', w / 2, h / 2 + 48);
      return;
    }
    const tierInk = card.tier === 1 ? '#2f6a4a' : card.tier === 2 ? '#8a4b1f' : '#6b1f3a';
    ctx.fillStyle = '#f6efe2';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = tierInk;
    ctx.fillRect(0, 0, w, 118);
    ctx.fillStyle = '#f3d48a';
    ctx.fillRect(0, 118, w, 10);
    ctx.fillStyle = '#fff8ea';
    ctx.font = '700 36px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('TIER ' + card.tier, 28, 72);
    if (card.points) {
      ctx.beginPath();
      ctx.arc(w - 70, 64, 40, 0, Math.PI * 2);
      ctx.fillStyle = '#f0c14b';
      ctx.fill();
      ctx.fillStyle = '#3a2208';
      ctx.font = '800 42px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(card.points), w - 70, 78);
    }
    paintGem(ctx, card.bonus, w - 78, 210, 42);
    ctx.fillStyle = '#3b2a20';
    ctx.font = '600 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(card.bonus.toUpperCase(), w - 78, 272);
    // Merchant vignette
    ctx.fillStyle = '#eadcc4';
    ctx.fillRect(36, 160, 300, 280);
    ctx.fillStyle = GEM_HEX[card.bonus];
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.ellipse(186, 300, 110, 80, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#5a3b28';
    ctx.beginPath();
    ctx.arc(186, 250, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(146, 292, 80, 110);
    ctx.fillStyle = '#d9b48a';
    ctx.fillRect(160, 300, 52, 18);
    let y = 500;
    for (const gem of GEMS) {
      const n = card.cost[gem];
      if (!n) continue;
      paintGem(ctx, gem, 70, y, 26);
      ctx.fillStyle = '#2a1c14';
      ctx.font = '800 34px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(n), 112, y + 12);
      y += 42;
    }
    ctx.strokeStyle = '#c4a574';
    ctx.lineWidth = 16;
    ctx.strokeRect(10, 10, w - 20, h - 20);
  });
}

function nobleTexture(noble) {
  return map(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#3d2418';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f0d7a2';
    ctx.fillRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = '#6b1f3a';
    ctx.fillRect(18, 18, w - 36, 90);
    ctx.fillStyle = '#f7e7b8';
    ctx.font = '800 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('NOBLE', w / 2, 78);
    ctx.fillStyle = '#3a2208';
    ctx.font = '800 64px Georgia, serif';
    ctx.fillText('3', w / 2, 200);
    let x = 90;
    for (const gem of GEMS) {
      const n = noble.need[gem];
      if (!n) continue;
      paintGem(ctx, gem, x, 320, 36);
      ctx.fillStyle = '#2a1c14';
      ctx.font = '800 32px Georgia, serif';
      ctx.fillText(String(n), x, 390);
      x += 110;
    }
    ctx.strokeStyle = '#b8893d';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, w - 24, h - 24);
  });
}

function tokenTexture(gem, count) {
  return map(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.fillStyle = gem === 'gold' ? '#c9a227' : '#d8c7a2';
    ctx.fill();
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#f3e2b0';
    ctx.stroke();
    paintGem(ctx, gem, 128, 118, 52);
    ctx.fillStyle = '#1b120c';
    ctx.beginPath();
    ctx.arc(196, 196, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(count), 196, 210);
  });
}

function woodTexture() {
  return map(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#4a2c1c';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i++) {
      ctx.strokeStyle = i % 2 ? '#5a3824' : '#3b2216';
      ctx.lineWidth = 8 + (i % 5);
      ctx.beginPath();
      ctx.moveTo(0, i * 22);
      ctx.bezierCurveTo(w * 0.3, i * 22 + 10, w * 0.7, i * 22 - 8, w, i * 22 + 4);
      ctx.stroke();
    }
  });
}

function velvetTexture() {
  return map(1024, 1024, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.7);
    g.addColorStop(0, '#1f6a4a');
    g.addColorStop(0.55, '#0f3d2e');
    g.addColorStop(1, '#3a1220');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff10' : '#00000018';
      ctx.fillRect((i * 73) % w, (i * 41) % h, 2, 2);
    }
  });
}

const PRESETS = {
  table: { pos: [0, 11.5, 12.8], target: [0, 0.2, 0.4] },
  market: { pos: [0, 8.4, 6.2], target: [0, 0.3, -1.4] },
  hand: { pos: [0, 7.2, 10.6], target: [0, 0.2, 3.6] },
};

export function createSplendorView(canvas, gl) {
  const engine = renderer(canvas, gl);
  const scene = new T.Scene();
  scene.background = new T.Color(0x140e0c);
  const camera = new T.PerspectiveCamera(42, 1, 0.1, 80);
  camera.position.set(...PRESETS.table.pos);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 7;
  controls.maxDistance = 18;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.minPolarAngle = 0.42;
  controls.target.set(...PRESETS.table.target);
  controls.enablePan = false;
  engine.r.shadowMap.enabled = true;
  engine.r.shadowMap.type = T.PCFSoftShadowMap;
  engine.r.toneMapping = T.ACESFilmicToneMapping;
  engine.r.toneMappingExposure = 1.05;

  scene.add(new T.HemisphereLight(0xfff1d6, 0x1a2420, 0.72));
  const key = new T.DirectionalLight(0xfff4e0, 1.55);
  key.position.set(-6, 12, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 30 });
  scene.add(key);
  const rim = new T.DirectionalLight(0xffc9a0, 0.85);
  rim.position.set(7, 5, -8);
  scene.add(rim);
  const fill = new T.PointLight(0x88ffd0, 0.35, 24);
  fill.position.set(0, 4, 2);
  scene.add(fill);

  const wood = woodTexture();
  wood.wrapS = wood.wrapT = T.RepeatWrapping;
  wood.repeat.set(2, 2);
  const velvet = velvetTexture();
  const table = new T.Mesh(
    new T.CylinderGeometry(11.4, 11.8, 0.55, 64),
    new T.MeshStandardMaterial({ map: wood, roughness: 0.62, metalness: 0.08 }),
  );
  table.receiveShadow = true;
  table.position.y = -0.28;
  scene.add(table);
  const cloth = new T.Mesh(
    new T.CircleGeometry(9.6, 64),
    new T.MeshStandardMaterial({ map: velvet, roughness: 0.92, metalness: 0.02 }),
  );
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.y = 0.01;
  cloth.receiveShadow = true;
  scene.add(cloth);

  const root = new T.Group();
  scene.add(root);
  const pickables = [];
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  let hover = null;
  let reduced = false;
  let preset = 'table';
  let dirty = true;
  let selected = [];
  let wasPortrait = false;

  const cardGeo = new RoundedBoxGeometry(1.18, 0.045, 1.66, 2, 0.04);
  const nobleGeo = new RoundedBoxGeometry(1.28, 0.08, 1.28, 2, 0.05);
  const tokenGeo = new T.CylinderGeometry(0.38, 0.4, 0.1, 28);
  const badgeGeo = new T.CircleGeometry(0.4, 28);
  const hitGeo = new T.CylinderGeometry(0.48, 0.48, 0.9, 12);
  const sharedGeo = new Set([cardGeo, nobleGeo, tokenGeo, badgeGeo, hitGeo]);

  function disposeMaterial(material) {
    if (!material) return;
    const list = Array.isArray(material) ? material : [material];
    for (const m of list) {
      m.map?.dispose?.();
      m.dispose?.();
    }
  }

  function clearRoot() {
    while (root.children.length) {
      const o = root.children.pop();
      o.traverse((m) => {
        disposeMaterial(m.material);
        if (m.geometry && !sharedGeo.has(m.geometry)) m.geometry.dispose?.();
      });
    }
    pickables.length = 0;
  }

  function addPick(mesh, data) {
    mesh.userData.pick = data;
    pickables.push(mesh);
  }

  function makeCard(card, faceUp, x, y, z, pick) {
    const tex = cardTexture(card, faceUp);
    const mat = new T.MeshStandardMaterial({
      map: tex,
      roughness: 0.48,
      metalness: 0.08,
    });
    const mesh = new T.Mesh(cardGeo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    if (pick) addPick(mesh, pick);
    return mesh;
  }

  function makeTokenStack(gem, count, x, z, pick) {
    const group = new T.Group();
    const n = Math.max(1, Math.min(count, 7));
    for (let i = 0; i < n; i++) {
      const body = new T.Mesh(
        tokenGeo,
        new T.MeshStandardMaterial({
          color: GEM_NUM[gem],
          metalness: gem === 'gold' || gem === 'diamond' ? 0.55 : 0.28,
          roughness: 0.28,
        }),
      );
      body.position.y = 0.06 + i * 0.11;
      body.castShadow = true;
      group.add(body);
    }
    const badge = new T.Mesh(
      badgeGeo,
      new T.MeshStandardMaterial({ map: tokenTexture(gem, count), transparent: true, roughness: 0.4 }),
    );
    badge.rotation.x = -Math.PI / 2;
    badge.position.y = 0.08 + n * 0.11;
    group.add(badge);
    group.position.set(x, 0, z);
    root.add(group);
    const hit = new T.Mesh(hitGeo, new T.MeshBasicMaterial({ visible: false }));
    hit.position.set(x, 0.4, z);
    root.add(hit);
    if (pick) addPick(hit, pick);
    group.userData.stack = true;
    return group;
  }

  function layout(state, ui) {
    clearRoot();
    selected = ui.selected || [];
    if (!state) return;
    const acting = state.players[state.turn] || state.players[ui.seat] || state.players[0];

    state.nobles.forEach((noble, i) => {
      const x = (i - (state.nobles.length - 1) / 2) * 1.55;
      const mesh = new T.Mesh(
        nobleGeo,
        new T.MeshStandardMaterial({ map: nobleTexture(noble), roughness: 0.4, metalness: 0.18 }),
      );
      mesh.position.set(x, 0.08, -4.35);
      mesh.castShadow = true;
      root.add(mesh);
      addPick(mesh, { type: 'noble', id: noble.id });
    });

    for (const tier of [3, 2, 1]) {
      const z = -2.55 + (3 - tier) * 1.85;
      const deckCount = state.decks[tier].length;
      if (deckCount > 0) {
        const deck = makeCard({ tier, hidden: true }, false, -4.55, 0.06 + deckCount * 0.004, z, {
          type: 'deck',
          tier,
        });
        deck.userData.count = deckCount;
      }
      state.market[tier].forEach((card, index) => {
        if (!card) return;
        const mesh = makeCard(card, true, -2.55 + index * 1.5, 0.07, z, {
          type: 'card',
          source: 'market',
          cardId: card.id,
          tier,
          index,
        });
        if (acting && canAfford(acting, card) && ui.canAct) {
          mesh.material.emissive = new T.Color(0x3d8f55);
          mesh.material.emissiveIntensity = 0.18;
          mesh.material.userData.affordable = true;
        }
      });
    }

    [...GEMS, GOLD].forEach((gem, i) => {
      const x = -3.4 + i * 1.35;
      const stack = makeTokenStack(gem, state.bank[gem], x, 3.15, { type: 'token', gem });
      if (selected.includes(gem)) stack.position.y = 0.16;
    });

    const me = state.players[ui.seat] || state.players[0];
    me.reserved.forEach((card, i) => {
      makeCard(card, !card.hidden, -3.3 + i * 1.35, 0.07, 4.55, {
        type: 'card',
        source: 'reserved',
        cardId: card.id,
        index: i,
      });
    });
    dirty = true;
  }

  function portrait() {
    return camera.aspect < 0.85;
  }

  function setPreset(name) {
    preset = name;
    if (portrait() && name === 'table') {
      camera.position.set(0, 22.8, 13.8);
      controls.target.set(0, 0.08, -2.95);
    } else if (portrait() && name === 'hand') {
      camera.position.set(0, 22.6, 18.4);
      controls.target.set(0, 0.04, -1.15);
    } else {
      const p = PRESETS[name] || PRESETS.table;
      camera.position.set(...p.pos);
      controls.target.set(...p.target);
    }
    controls.update();
    dirty = true;
  }

  function resize() {
    const w = canvas.clientWidth || canvas.parentElement?.clientWidth || 1;
    const h = canvas.clientHeight || canvas.parentElement?.clientHeight || 1;
    if (w < 2 || h < 2) return 1;
    const aspect = engine.size();
    camera.aspect = aspect || w / h;
    const nextPortrait = camera.aspect < 0.85;
    camera.fov = nextPortrait ? 54 : 42;
    controls.maxDistance = nextPortrait ? 24 : 18;
    camera.updateProjectionMatrix();
    if (nextPortrait !== wasPortrait) setPreset(preset);
    wasPortrait = nextPortrait;
    dirty = true;
    return camera.aspect;
  }

  function hitAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    return hits[0]?.object?.userData?.pick || null;
  }

  function setHover(clientX, clientY) {
    hover = clientX == null ? null : hitAt(clientX, clientY);
    canvas.style.cursor = hover ? 'pointer' : 'grab';
    dirty = true;
    return hover;
  }

  function tick(dt) {
    if (document.hidden) return;
    controls.update();
    for (const obj of pickables) {
      if (!obj.material?.emissive) continue;
      const affordable = obj.material.userData?.affordable;
      obj.material.emissiveIntensity = hover && obj.userData.pick === hover ? 0.28 : affordable ? 0.18 : 0;
    }
    engine.render(scene, camera, dt);
    dirty = false;
  }

  function setReduced(value) {
    reduced = !!value;
    controls.enableDamping = !reduced;
  }

  resize();
  setPreset('table');
  return {
    layout,
    tick,
    resize,
    hitAt,
    setHover,
    setPreset,
    setReduced,
    get preset() {
      return preset;
    },
    get dirty() {
      return dirty || controls.enableDamping;
    },
    markDirty() {
      dirty = true;
    },
  };
}
