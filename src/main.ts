import { Color, OrthographicCamera, Scene } from 'three/webgpu';
import { parseParams } from './core/params';
import { createRenderer, readFrame } from './render/renderer';

const params = parseParams(location.search);
const canvas = document.querySelector<HTMLCanvasElement>('#scene');
if (!canvas) throw new Error('Falta el canvas');

const { renderer, backend } = await createRenderer(canvas, params.forceWebGL);
renderer.setSize(innerWidth, innerHeight, false);
const scene = new Scene();
scene.background = new Color('#ece4d4');
const camera = new OrthographicCamera();
const draw = (): void => {
  renderer.render(scene, camera);
};
draw();
if (params.test) Object.assign(window, { __eclipse: { read: () => readFrame(renderer, draw) } });
document.documentElement.dataset.backend = backend;
document.documentElement.dataset.ready = 'true';
