import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  Color,
  ColorManagement,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  LineBasicMaterial,
  LineLoop,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from "three";
import { DEFAULT_SCRUB } from "@workspace/seat-map/scrub";
import { COLS, ME, PLACES, seeded } from "./audience.ts";
import { createBackdrop } from "./backdrop.ts";
import type { PhoneLook, Shot } from "./film.ts";
import { FRONT_HEIGHT, FRONT_WIDTH, PHONE_HEIGHT, PHONE_WIDTH } from "./stage.ts";

// Colours are used as written, as in the sketch this look comes from.
ColorManagement.enabled = false;

const SEAT_GAP = 0.44;
const ROW_GAP = 0.9;
/** How far away the viewer's own row is. */
const NEAR = 1.05;
const TAU = 2 * Math.PI;

function roundedRect(w: number, h: number, r: number): Shape {
  const shape = new Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);
  return shape;
}

function glowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,.38)");
  gradient.addColorStop(0.7, "rgba(255,255,255,.08)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return new CanvasTexture(canvas);
}

const bodyShape = new ExtrudeGeometry(roundedRect(0.0375, 0.0775, 0.009), {
  depth: 0.007,
  bevelEnabled: true,
  bevelSize: 0.0008,
  bevelThickness: 0.0008,
  bevelSegments: 2,
  curveSegments: 8,
}).translate(0, 0, -0.0035);
const screenShape = new ShapeGeometry(roundedRect(0.0352, 0.0752, 0.0075), 8);
const edgeShape = new BufferGeometry().setFromPoints(
  roundedRect(0.0383, 0.0783, 0.009)
    .getPoints(8)
    .map(({ x, y }) => new Vector3(x, y, 0.005)),
);

const DARK_SCREEN = new Color(0x08_08_0a);

const LIT = new Color(DEFAULT_SCRUB.colour.hex);
/** The light of what's on a phone's screen. */
const SCREEN_LIGHT = [0x8f, 0x9b, 0xc4] as const;

/** What a phone's screen shows, redrawn only when what it says changes. */
function phoneScreen(pixelsPerPoint: number) {
  const canvas = document.createElement("canvas");
  canvas.width = PHONE_WIDTH * pixelsPerPoint;
  canvas.height = PHONE_HEIGHT * pixelsPerPoint;
  const ctx = canvas.getContext("2d")!;
  const map = new CanvasTexture(canvas);
  map.anisotropy = 8;
  // A shape's texture coordinates are its own, from its middle.
  map.repeat.set(1 / 0.0704, 1 / 0.1504);
  map.offset.set(0.5, 0.5);
  const material = new MeshBasicMaterial({ map, transparent: true });
  const mesh = new Mesh(screenShape, material);
  mesh.position.z = 0.0049;
  let drawn = "";
  return {
    mesh,
    show: ({ says, draw, showing }: PhoneLook) => {
      mesh.visible = showing > 0;
      material.opacity = showing;
      if (mesh.visible && says !== drawn) {
        drawn = says;
        draw(ctx);
        map.needsUpdate = true;
      }
    },
  };
}

type Phone = (shot: Shot) => void;

/** The dark room from the back row: a phone in each seat, the viewer's own up close, and the front screen beyond. */
export function createRoom(canvas: HTMLCanvasElement, front: HTMLCanvasElement) {
  const scene = new Scene();
  scene.background = new Color(0x03_03_04);
  scene.add(new AmbientLight(0xff_ff_ff, 1.7));
  const fromFront = new DirectionalLight(0xaa_b4_d8, 1.9);
  fromFront.position.set(-1, 2, -3);
  scene.add(fromFront);

  const camera = new PerspectiveCamera(46.4, canvas.width / canvas.height, 0.02, 30);
  camera.rotation.x = -0.11;

  const glow = glowTexture();
  const body = new MeshLambertMaterial({ color: 0x2a_2a_31 });
  const edge = new LineBasicMaterial({ color: 0x4a_4a_55 });
  const random = seeded(11);
  const either = (most: number) => (random() * 2 - 1) * most;

  function addPhone(id: string): Phone {
    const own = id === ME;
    const { x, y } = PLACES.get(id)!;
    const group = new Group();
    const screen = new MeshBasicMaterial();
    const halo = new SpriteMaterial({ map: glow, blending: AdditiveBlending, depthWrite: false });
    halo.transparent = false;
    const screenMesh = new Mesh(screenShape, screen);
    screenMesh.position.z = 0.0046;
    const haloSprite = new Sprite(halo);
    haloSprite.position.z = 0.03;
    haloSprite.scale.setScalar(own ? 0.4 : 0.42);
    haloSprite.renderOrder = -1;
    const shown = phoneScreen(own ? 3 : 1);
    const light = new Color();
    group.add(new Mesh(bodyShape, body), new LineLoop(edgeShape, edge));
    group.add(screenMesh, haloSprite, shown.mesh);

    const back = 1 - y;
    const tilt = { x: -0.9 + either(0.16), y: either(0.28), z: either(0.13) };
    if (own) {
      group.position.set(0.05, -0.168, -0.43);
      Object.assign(tilt, { x: -0.92, y: -0.08, z: -0.12 });
    } else {
      const myColumn = PLACES.get(ME)!.x;
      group.scale.setScalar(1.45);
      group.position.set(
        (x - myColumn) * (COLS - 1) * SEAT_GAP + either(0.045),
        (back === 0 ? -0.5 : -0.78) + either(0.035),
        -(NEAR + back * 4 * ROW_GAP) + either(0.07),
      );
    }
    scene.add(group);

    const rest = group.position.clone();
    const phase = random() * TAU;
    // Whole cycles, so a clip ends as it starts.
    const cycles = 1 + Math.floor(random() * 2);
    const drift = own ? 0.003 : 0.009;
    return ({ sway, lowered, phoneOf }) => {
      const slow = Math.sin(TAU * sway * cycles + phase);
      const other = Math.cos(TAU * sway + phase * 1.7);
      // Held up to be read while mapping, then out of the crowd's way.
      const raised = own ? 1 - lowered : 0;
      group.position.set(
        rest.x + slow * drift + raised * 0.03,
        rest.y + other * drift + raised * 0.04,
        rest.z + raised * 0.03,
      );
      group.rotation.set(
        tilt.x + other * 0.03 + raised * 0.34,
        tilt.y + slow * 0.045,
        tilt.z + other * 0.03 + raised * 0.04,
      );
      const look = phoneOf(id);
      screen.color.copy(DARK_SCREEN).lerp(LIT, look.level);
      halo.color.copy(LIT).multiplyScalar(look.level * 0.62);
      const [r, g, b] = look.colour ?? SCREEN_LIGHT;
      light.setRGB(r / 255, g / 255, b / 255).multiplyScalar(look.showing * look.light);
      halo.color.add(light);
      shown.show(look);
    };
  }

  const phones = [...PLACES.keys()].map(addPhone);

  const frontTexture = new CanvasTexture(front);
  frontTexture.minFilter = LinearFilter;
  frontTexture.generateMipmaps = false;
  const height = 3.2;
  const width = (height * FRONT_WIDTH) / FRONT_HEIGHT;
  const frontMesh = new Mesh(
    new PlaneGeometry(width, height),
    new MeshBasicMaterial({ map: frontTexture }),
  );
  frontMesh.position.set(-0.3, 0.84, -9);
  frontMesh.renderOrder = -3;
  const frontHalo = new Sprite(
    new SpriteMaterial({ map: glow, color: 0x55_66_aa, blending: AdditiveBlending, opacity: 0.18 }),
  );
  frontHalo.material.transparent = false;
  frontHalo.material.depthWrite = false;
  // It faces the camera, so it'd cut through the curtain, which doesn't quite.
  frontHalo.material.depthTest = false;
  frontHalo.position.set(-0.3, 0.86, -9.1);
  frontHalo.scale.set(13, 8.5, 1);
  frontHalo.renderOrder = -5;
  const backdrop = createBackdrop(front, width, height);
  backdrop.group.position.copy(frontMesh.position);
  scene.add(frontMesh, frontHalo, backdrop.group);

  // Right in front of the camera, over everything.
  const dark = new MeshBasicMaterial({ color: 0, transparent: true, depthTest: false });
  const curtain = new Mesh(new PlaneGeometry(1, 1), dark);
  curtain.position.z = -0.1;
  curtain.renderOrder = 1;
  camera.add(curtain);
  scene.add(camera);

  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setSize(canvas.width, canvas.height, false);

  return {
    /** Draws one frame, with the front as it's drawn now. */
    draw: (shot: Shot) => {
      for (const phone of phones) {
        phone(shot);
      }
      dark.opacity = shot.dark ?? 0;
      curtain.visible = dark.opacity > 0;
      frontTexture.needsUpdate = true;
      backdrop.light();
      renderer.render(scene, camera);
    },
  };
}
