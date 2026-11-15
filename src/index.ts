import {fileURLToPath} from "node:url";
import type {RenderOptions} from "rendrix/render";
import {loadProject} from "./loader";
export {parseProject,totalFrames,videoSchema,sceneSchema} from "./schema";
export {loadProject} from "./loader";
export type {JsonScene,JsonVideoProject} from "./schema";

/** Use only the public Rendrix render API; never modify the native renderer. */
export async function renderJsonFile(options:{
  input:string;out:string;engine?:string;overwrite?:boolean;signal?:AbortSignal;
  onProgress?:RenderOptions["onProgress"];
}) {
  const loaded=await loadProject(options.input);
  // Native Rendrix is intentionally loaded only when actual rendering starts.
  // JSON inspection and validation work with Bun + Zod alone.
  const {render}=await import("rendrix/render");
  return render({
    input:fileURLToPath(new URL("./composition.tsx",import.meta.url)),
    out:options.out,
    renderer:"cpu", // GPU is deliberately experimental, outside this adapter.
    engine:options.engine,
    overwrite:options.overwrite??false,
    signal:options.signal,
    onProgress:options.onProgress,
    width:loaded.project.width,height:loaded.project.height,fps:loaded.project.fps,
    durationInFrames:loaded.durationInFrames,
    inputProps:{project:loaded.project},
    fonts:loaded.fonts,
  });
}
