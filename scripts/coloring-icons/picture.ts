import { Box3, Group, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { makeCanvas, once } from "@/lib/coloring/canvas";
import { setLight } from "@/lib/coloring/workshop/light";
import { Model } from "@/lib/coloring/workshop/model";
import { ICONS, type Icon, type IconName } from "./icons";

// Takes the pictures of the icons for public/coloring/icons: takePicture(name, 144), saved as webp. It needs a
// browser with 3D graphics, so it runs on a page, not in Node.

const FINER = 8, FILLED = 92;
const renderer = once(() => new WebGLRenderer({ antialias: true, alpha: true }));

/** The same look at a square of 100 units, and the same shadow, as the signs of the tool bar have. */
export function takePicture(name: IconName | Icon, size: number) {
  const { layers, turn, fill = FILLED, light = -45 } = typeof name === "string" ? (ICONS[name] as () => Icon)() : name;
  const models = layers.map((layer) => (layer instanceof Model ? layer : new Model(layer))), object = new Group().add(...models.map((model) => model.object)), scene = new Scene().add(object);
  for (const model of models) model.load({ color: "#992BF1" });
  object.rotation.set(...turn);
  const { min, max } = new Box3().setFromObject(object, true);
  object.scale.setScalar(fill / Math.max(max.x - min.x, max.y - min.y));
  object.position.set(-((min.x + max.x) / 2) * object.scale.x - 1, -((min.y + max.y) / 2) * object.scale.x + 1, 0);
  const from = new PerspectiveCamera((2 * Math.atan(50 / 700) * 180) / Math.PI, 1, 233, 2100);
  from.position.set(0, 0, 700);
  renderer().setSize(size * FINER, size * FINER, false);
  setLight(light, 1.03);
  const { canvas, context } = makeCanvas(size, size);
  context.imageSmoothingQuality = "high";
  models.forEach((model, layer) => {
    for (const other of models) other.object.visible = other === model;
    renderer().render(scene, from);
    const shadow = layer ? 0.024 : 0.03;
    context.shadowColor = `rgba(28, 28, 50, ${layer ? 0.42 : 0.22})`;
    context.shadowBlur = size * shadow * 1.6;
    context.shadowOffsetX = size * shadow * 0.5;
    context.shadowOffsetY = size * shadow * 0.6;
    context.drawImage(renderer().domElement, 0, 0, size, size);
  });
  return canvas;
}
