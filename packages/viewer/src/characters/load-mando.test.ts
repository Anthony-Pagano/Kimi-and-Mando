import { Box3, Vector3 } from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CLIP_NAMES, degrees, VISUALS, type Visuals } from "../config/visuals";
import { findMando, loadMando, placeholderMando } from "./load-mando";
import { mockStartState } from "../data/mock-script";
import { createApartment } from "../scene/apartment";
import { createDirector } from "./director";
import { createMandoAnimator } from "./mando-animator";
import { liftFor } from "./mando-clips";

// Node has Blob but not the browser's FileReader, which the exporter uses to
// pack a binary file. This stand-in reads a Blob the same way.
class NodeFileReader {
  result: ArrayBuffer | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(blob: Blob): void {
    void blob.arrayBuffer().then((bytes) => {
      this.result = bytes;
      this.onloadend?.();
    });
  }
}

/** Visuals whose GLB settings point at the placeholder's own names, as if the placeholder were the file. */
function withGlb(changes: Partial<Visuals["characters"]["mando"]["glb"]>): Visuals {
  const mando = VISUALS.characters.mando;
  return {
    ...VISUALS,
    characters: {
      ...VISUALS.characters,
      mando: {
        ...mando,
        glb: { ...mando.glb, pieces: { head: "head", shoulder: "shoulder", phone: "phone", gripRight: "gripRight", gripLeft: "gripLeft", gripFront: "gripFront" }, ...changes },
      },
    },
  };
}

let glb: ArrayBuffer;
beforeAll(async () => {
  (globalThis as Record<string, unknown>).FileReader ??= NodeFileReader;
  // The placeholder and its clips, written out as a GLB file: a stand-in for the Blender model.
  const placeholder = placeholderMando(VISUALS);
  placeholder.root.scale.setScalar(2); // the wrong size, so the loader has to fix it
  glb = (await new GLTFExporter().parseAsync(placeholder.root, {
    binary: true,
    animations: [...placeholder.clips],
  })) as ArrayBuffer;
});
afterEach(() => vi.restoreAllMocks());

describe("loading Mando from a GLB file", () => {
  it("scales him to his height, feet on the floor", async () => {
    const mando = await loadMando(glb, withGlb({}));
    mando.root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(mando.root);
    expect(box.max.y - box.min.y).toBeCloseTo(VISUALS.characters.mando.height, 3);
    expect(box.min.y).toBeCloseTo(0, 3);
  });

  it("finds his pieces by the configured names, and a body to lift", async () => {
    const mando = await loadMando(glb, withGlb({}));
    for (const piece of ["body", "head", "shoulder", "phone"]) expect(mando.pieces[piece], piece).toBeDefined();
    expect(mando.pieces.body!.name).toBe("lift");
  });

  it("finds every clip and the animator plays them", async () => {
    const visuals = withGlb({});
    const mando = await loadMando(glb, visuals);
    expect(mando.clips.map((clip) => clip.name)).toEqual([...CLIP_NAMES]);
    const animator = createMandoAnimator(mando.root, mando.clips, visuals);
    animator.play("sit");
    animator.update(0);
    expect(mando.root.getObjectByName("legs")!.rotation.x).toBeCloseTo(degrees(-90));
  });

  it("matches a clip whose name in the file differs from the viewer's", async () => {
    // The file calls its sitting clip "sit"; the config says the viewer's sitPhone is that clip.
    const mando = await loadMando(glb, withGlb({ clipNames: { ...VISUALS.characters.mando.glb.clipNames, sitPhone: "sit" } }));
    const sitPhone = mando.clips.find((clip) => clip.name === "sitPhone")!;
    const standIns = VISUALS.characters.mando.clips.standIns;
    expect(standIns.sit.seconds).not.toBe(standIns.sitPhone.seconds);
    expect(sitPhone.duration).toBeCloseTo(standIns.sit.seconds);
  });

  it("leaves out a clip the file hasn't got, says so, and idle plays instead", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const visuals = withGlb({ clipNames: { ...VISUALS.characters.mando.glb.clipNames, eat: "noSuchClip" } });
    const mando = await loadMando(glb, visuals);
    expect(mando.clips.map((clip) => clip.name)).not.toContain("eat");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("noSuchClip"));
    const animator = createMandoAnimator(mando.root, mando.clips, visuals);
    animator.play("eat");
    animator.update(0);
    expect([...animator.weights().keys()]).toEqual(["idle"]);
  });

  it("finds his mood faces, and says which are missing (his face then stays as it is)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const visuals = withGlb({ faces: { ...VISUALS.characters.mando.glb.faces, smug: "noSuchFace" } });
    const mando = await loadMando(glb, visuals);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("noSuchFace"));
    expect(mando.pieces.faceSmug).toBeUndefined();
    for (const name of ["faceBored", "faceGuilty", "faceExcited"]) expect(mando.pieces[name], name).toBeDefined();
  });

  it("refuses a file without an idle clip: everything falls back to it", async () => {
    const visuals = withGlb({ clipNames: { ...VISUALS.characters.mando.glb.clipNames, idle: "noIdleHere" } });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(loadMando(glb, visuals)).rejects.toThrow(/noIdleHere/);
  });

  it("refuses a file without a piece the viewer needs, naming it", async () => {
    await expect(loadMando(glb, withGlb({ pieces: { head: "head", shoulder: "mixamorigLeftArm", phone: "phone", gripRight: "gripRight", gripLeft: "gripLeft", gripFront: "gripFront" } }))).rejects.toThrow(
      /mixamorigLeftArm/,
    );
  });
});

describe("the director with a loaded Mando", () => {
  it("seats him on the couch and keeps Kimi by his shoulder", async () => {
    const visuals = withGlb({});
    const mando = await loadMando(glb, visuals);
    const director = createDirector(createApartment(visuals), visuals, { mando });
    const start = mockStartState(Date.parse(visuals.mock.firstMidnight));
    const couch = visuals.characters.spots.couch;
    director.apply({
      state: { ...start, mando: { ...start.mando, location: "livingArea", activity: { action: "watchTv", startedAt: 0, endsAt: 1 } } },
      log: [],
    });
    for (let frame = 0; frame < 120; frame++) director.tick(1 / 30);
    expect(director.mandoClip).toBe("sit");
    expect(mando.pieces.body!.position.y).toBeCloseTo(liftFor("sit", couch.seat!, visuals));
    mando.root.updateMatrixWorld(true);
    const shoulder = mando.pieces.shoulder!.getWorldPosition(new Vector3());
    expect(director.kimi.root.position.distanceTo(shoulder)).toBeLessThan(0.8);
  });
});

describe("finding Mando for the page", () => {
  const serve = (status: number, body: ArrayBuffer | string): void => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(body, { status }));
  };

  it("uses the placeholder when there's no file", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    serve(404, "Not found");
    const mando = await findMando(VISUALS);
    expect(mando.pieces.legs).toBeDefined();
  });

  it("treats a page sent instead of the file as no file, not a broken one", async () => {
    // Vite's dev server answers a missing file with the page itself.
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    serve(200, "<!doctype html><html></html>");
    const mando = await findMando(VISUALS);
    expect(mando.pieces.legs).toBeDefined();
    expect(info).toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it("uses the placeholder, with a warning, when the file is broken", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    // The config's real node names (mixamorig…) aren't in this file.
    serve(200, glb.slice(0));
    const mando = await findMando(VISUALS);
    expect(mando.pieces.legs).toBeDefined();
    expect(warn).toHaveBeenCalled();
  });

  it("loads the file when it's there", async () => {
    serve(200, glb.slice(0));
    const mando = await findMando(withGlb({}));
    expect(mando.pieces.body!.name).toBe("lift");
  });
});
