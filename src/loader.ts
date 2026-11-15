import {dirname, isAbsolute, relative, resolve, sep} from "node:path";
import {realpath} from "node:fs/promises";
import {parseProject,totalFrames,type JsonVideoProject} from "./schema";

export interface LoadedProject {
  source:string;
  project:JsonVideoProject;
  durationInFrames:number;
  fonts:string[];
}

function assetPath(root:string, asset:string):string {
  if(isAbsolute(asset)||asset.includes("\\")||asset.includes("\0"))
    throw new Error(`Invalid local asset path: ${asset}`);
  const full=resolve(root,asset);
  const path=relative(root,full);
  if(path===".."||path.startsWith(`..${sep}`)||isAbsolute(path))
    throw new Error(`Asset escapes project directory: ${asset}`);
  return full;
}

/** Validate and resolve assets before starting the native renderer. */
export async function loadProject(file:string):Promise<LoadedProject> {
  const source=resolve(file);
  const json:unknown=await Bun.file(source).json();
  const parsed=parseProject(json);
  // Reject symbolic links pointing outside the project directory, too.
  const root=await realpath(dirname(source));
  const dependencies=new Set<string>();
  const project:JsonVideoProject={
    ...parsed,
    scenes:parsed.scenes.map(scene=>{
      if(scene.voice)dependencies.add(scene.voice.src);
      if(scene.kind==="image")dependencies.add(scene.src);
      return {
        ...scene,
        ...(scene.kind==="image"?{src:assetPath(root,scene.src)}:{}),
        ...(scene.voice?{voice:{...scene.voice,src:assetPath(root,scene.voice.src)}}:{}),
      } as typeof scene;
    }),
    ...(parsed.music?{music:{...parsed.music,src:assetPath(root,parsed.music.src)}}:{}),
  };
  if(parsed.music)dependencies.add(parsed.music.src);
  for(const font of parsed.fonts)dependencies.add(font);
  for(const asset of dependencies){
    const full=assetPath(root,asset);
    if(!await Bun.file(full).exists())throw new Error(`Missing asset: ${asset}`);
    // A valid relative filename could still be a symlink to /private or ../.
    const canonical=await realpath(full);
    const destination=relative(root,canonical);
    if(destination===".."||destination.startsWith(`..${sep}`)||isAbsolute(destination))
      throw new Error(`Asset symlink escapes project directory: ${asset}`);
  }
  return {source,project,durationInFrames:totalFrames(project),
    fonts:parsed.fonts.map(font=>assetPath(root,font))};
}
