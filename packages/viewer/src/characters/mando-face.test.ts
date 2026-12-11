import { Box3, Raycaster, Vector3, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import { faceName, MANDO_MOODS, VISUALS } from "../config/visuals";
import { createMandoFace } from "./mando-face";
import { createMando } from "./models";

const shown = (mando: ReturnType<typeof createMando>): string[] =>
  MANDO_MOODS.filter((mood) => mando.pieces[faceName(mood)]!.visible);

describe("Mando's face", () => {
  it("has one face per mood, and starts bored", () => {
    const mando = createMando(VISUALS);
    for (const mood of MANDO_MOODS) expect(mando.pieces[faceName(mood)], mood).toBeDefined();
    createMandoFace(mando);
    expect(shown(mando)).toEqual(["bored"]);
  });

  it("shows only the current mood's face", () => {
    const mando = createMando(VISUALS);
    const face = createMandoFace(mando);
    for (const mood of MANDO_MOODS) {
      face.show(mood);
      expect(shown(mando)).toEqual([mood]);
    }
  });

  it("shows every part of each face from the front: none sunk inside his head", () => {
    const mando = createMando(VISUALS);
    const face = createMandoFace(mando);
    const ray = new Raycaster();
    const shownAll = (object: Object3D): boolean => {
      for (let at: Object3D | null = object; at; at = at.parent) if (!at.visible) return false;
      return true;
    };
    for (const mood of MANDO_MOODS) {
      face.show(mood);
      mando.root.updateMatrixWorld(true);
      const group = mando.pieces[faceName(mood)]!;
      group.traverse((part) => {
        if (part === group) return;
        // Look straight at the part's middle from in front of him.
        const middle = part.getWorldPosition(new Vector3());
        ray.set(new Vector3(middle.x, middle.y, 5), new Vector3(0, 0, -1));
        const first = ray.intersectObject(mando.root, true).find((hit) => shownAll(hit.object));
        let inFace = false;
        for (let at: Object3D | null = first?.object ?? null; at; at = at.parent) if (at === group) inFace = true;
        expect(inFace, `${mood}: ${part.name || "a part"} at ${middle.toArray().map((n) => n.toFixed(3))}`).toBe(true);
      });
    }
  });

  it("keeps every face on the front of his head", () => {
    const mando = createMando(VISUALS);
    mando.root.updateMatrixWorld(true);
    const head = mando.pieces.head!;
    const headBox = new Box3().setFromObject(head);
    const middle = head.getWorldPosition(new Vector3());
    for (const mood of MANDO_MOODS) {
      const box = new Box3().setFromObject(mando.pieces[faceName(mood)]!);
      // Within the head's bounds (the sweat drop sits at its edge), and in front of its middle.
      expect(box.min.y, mood).toBeGreaterThan(headBox.min.y);
      expect(box.max.y, mood).toBeLessThan(headBox.max.y);
      expect(Math.max(Math.abs(box.min.x), Math.abs(box.max.x)), mood).toBeLessThan(headBox.max.x + 0.03);
      expect(box.min.z, mood).toBeGreaterThan(middle.z);
    }
  });

  it("looks away when guilty and opens wide when excited", () => {
    const parts = (mood: (typeof MANDO_MOODS)[number]) => VISUALS.characters.mando.model.children!.find((group) => group.name === "head")!.children!.find((group) => group.name === faceName(mood))!.parts;
    const pupils = (mood: (typeof MANDO_MOODS)[number]) => parts(mood).filter((part) => part.color === "#2A1E18");
    // Guilty: both pupils off to the same side of their eye.
    const guilty = pupils("guilty").map((part) => part.at[0] - Math.sign(part.at[0]) * 0.075);
    expect(guilty.every((dx) => dx < -0.005)).toBe(true);
    // Guilty has a sweat drop; excited has an open mouth, bigger than the bored half-smile.
    expect(parts("guilty").some((part) => part.color === "#9BD3F0")).toBe(true);
    const mouth = (mood: (typeof MANDO_MOODS)[number]) => parts(mood).find((part) => part.color === "#5A2E2A")!;
    expect(mouth("excited").shape).toBe("sphere");
    expect(mouth("bored").shape).toBe("capsule");
  });

  it("does nothing on a model without mood faces (a file not made for them)", () => {
    const face = createMandoFace({ root: createMando(VISUALS).root, pieces: {} });
    expect(() => face.show("smug")).not.toThrow();
  });
});
