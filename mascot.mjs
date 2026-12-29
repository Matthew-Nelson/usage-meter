import * as THREE from './node_modules/three/build/three.module.js';

const SIZE = 76;
const GRAY = new THREE.Color('#8e8e93');
const MOODS = {
  calm: { spin: 0.4, wobble: 0, eyes: 1, gray: 0 },
  worried: { spin: 2.4, wobble: 0.08, eyes: 1.3, gray: 0 },
  asleep: { spin: 0, wobble: 0, eyes: 0.12, gray: 0.75 },
  unknown: { spin: 0, wobble: 0, eyes: 1, gray: 0.75 },
};

// Each builder returns the body, plus the part of it that spins.
function star(material) {
  const points = 9;
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i / (points * 2)) * Math.PI * 2;
    const radius = i % 2 ? 0.68 : 1.12;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
    depth: 0.3, bevelThickness: 0.16, bevelSize: 0.1, bevelSegments: 5,
  }).center(), material);
  return { body, spinner: body };
}

function gem(material) {
  material.flatShading = true;
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15), material);
  return { body, spinner: body };
}

function planet(material) {
  const spinner = new THREE.Group();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), material);
  moon.position.x = 1.18;
  spinner.add(new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.05, 12, 64), material), moon);
  // Tipped so the near side of the ring passes below the eyes.
  const orbit = new THREE.Group();
  orbit.rotation.x = -1.2;
  orbit.add(spinner);
  const body = new THREE.Group();
  body.rotation.z = 0.25;
  body.add(new THREE.Mesh(new THREE.SphereGeometry(0.85, 40, 32), material), orbit);
  return { body, spinner };
}

// The body spins behind a face that keeps looking at you, so each kind needs the
// axis it spins on, how far forward its eyes sit to clear the body, and how far it
// can turn before eyes that far forward slide off the edge.
const KINDS = {
  star: { build: star, axis: 'z', eyeDepth: 0.36, maxTurn: 0.5 },
  gem: { build: gem, axis: 'y', eyeDepth: 1.12, maxTurn: 0.25 },
  planet: { build: planet, axis: 'z', eyeDepth: 0.84, maxTurn: 0.4 },
};

export function createMascot(canvas, kindName, hex) {
  const kind = KINDS[kindName];
  const color = new THREE.Color(hex);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(SIZE, SIZE, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.z = 5.6;
  const key = new THREE.DirectionalLight('#ffffff', 3);
  key.position.set(-2, 3, 4);
  scene.add(key, new THREE.HemisphereLight('#ffffff', '#8a7f99', 1.8));

  const material = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.2,
  });
  const { body, spinner } = kind.build(material);

  const eyeMaterial = new THREE.MeshBasicMaterial({ color: '#241a1f' });
  const eyes = [-0.24, 0.24].map((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), eyeMaterial);
    eye.position.set(x, 0.04, kind.eyeDepth);
    return eye;
  });

  const whole = new THREE.Group();
  whole.add(body, ...eyes);
  scene.add(whole);

  let mood = MOODS.unknown;
  let twirl = 0;
  let lookY = 0;

  return {
    setMood(name) { mood = MOODS[name]; },
    twirl() { twirl = Math.PI * 2; },
    // t and dt in seconds; look is the cursor direction, -1..1 on each axis.
    frame(t, dt, look) {
      twirl *= Math.exp(-3.5 * dt);
      const ease = 1 - Math.exp(-6 * dt);
      spinner.rotation[kind.axis] += mood.spin * dt;
      lookY = THREE.MathUtils.lerp(lookY, look.x * kind.maxTurn, ease);
      whole.rotation.y = lookY + twirl;
      whole.rotation.x = THREE.MathUtils.lerp(whole.rotation.x, look.y * kind.maxTurn, ease);
      whole.rotation.z = Math.sin(t * 11) * mood.wobble;
      whole.position.y = Math.sin(t * 1.6) * 0.05;
      material.color.lerp(color.clone().lerp(GRAY, mood.gray), ease);
      const blinking = t % 4 > 3.88;
      const open = blinking ? Math.min(mood.eyes, 0.12) : mood.eyes;
      for (const eye of eyes) eye.scale.set(0.085, 0.15 * open, 0.04);
      renderer.render(scene, camera);
    },
  };
}
