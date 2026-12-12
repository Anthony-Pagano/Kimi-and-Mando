import { Group, Mesh, PerspectiveCamera, Scene, Vector3 } from "three";
import { expect, it } from "vitest";
import { placeShown } from "./place-shown";

it("puts all that shows where three.js would, and what's hidden once it shows", () => {
  const scene = new Scene();
  const [arm, hand, cup] = [new Group(), new Group(), new Mesh()];
  const camera = new PerspectiveCamera();
  scene.add(arm);
  arm.add(hand, camera);
  hand.add(cup);
  arm.position.set(1, 2, 3);
  arm.rotation.y = 0.5;
  hand.position.set(0, 0.5, 0);
  hand.scale.setScalar(2);
  cup.position.set(0.1, 0, 0);
  camera.position.set(0, 1, 0);
  const places = (): number[][] => [arm, hand, cup, camera].map(({ matrixWorld }) => matrixWorld.toArray());
  /** The same, worked out by three.js. */
  const wanted = (): number[][] => {
    scene.updateMatrixWorld(true);
    return places();
  };
  placeShown(scene);
  const placed = places();
  expect(placed).toEqual(wanted());
  expect(camera.matrixWorldInverse.toArray()).toEqual(camera.matrixWorld.clone().invert().toArray());
  // He moves while it's hidden: it's where he is as soon as it shows, or as soon as somebody asks.
  cup.visible = false;
  arm.position.x = 5;
  placeShown(scene);
  expect(cup.matrixWorld.toArray()).toEqual(placed[2]);
  expect(cup.getWorldPosition(new Vector3()).x).toBeGreaterThan(4);
  arm.position.x = 9;
  cup.visible = true;
  placeShown(scene);
  expect(places()).toEqual(wanted());
});
