#!/usr/bin/env bun
import {parseArgs} from "node:util";
import {loadProject,renderJsonFile} from "./index";

async function main(){
  const {values,positionals}=parseArgs({
    args:Bun.argv.slice(2),allowPositionals:true,strict:true,
    options:{out:{type:"string"},engine:{type:"string"},
      overwrite:{type:"boolean",default:false},quiet:{type:"boolean",default:false}},
  });
  const [command,input]=positionals;
  if(!input||positionals.length!==2||!["validate","inspect","render"].includes(command))
    throw new Error("Usage: bun src/cli.ts validate|inspect|render PROJECT.json [--out FILE.mp4] [--engine PATH] [--overwrite]");
  if(command==="validate"||command==="inspect"){
    const loaded=await loadProject(input);
    console.log(JSON.stringify({valid:true,input:loaded.source,
      width:loaded.project.width,height:loaded.project.height,fps:loaded.project.fps,
      frames:loaded.durationInFrames,scenes:loaded.project.scenes.length,
      ...(command==="inspect"?{timeline:loaded.project.scenes.map(scene=>({
        id:scene.id,kind:scene.kind,durationInFrames:scene.durationInFrames,
      }))}:{}),
    },null,2));
    return;
  }
  if(!values.out)throw new Error("--out FILE.mp4 is required for render");
  const controller=new AbortController();
  const stop=()=>controller.abort(new Error("Render cancelled"));
  process.on("SIGINT",stop);
  process.on("SIGTERM",stop);
  try{
    const result=await renderJsonFile({input,out:values.out,engine:values.engine,
      overwrite:values.overwrite,signal:controller.signal,
      onProgress:values.quiet?undefined:p=>{
        if(p.completedFrames%30===0||p.completedFrames===p.totalFrames)
          console.error(`${p.completedFrames}/${p.totalFrames} frames / ${p.fps.toFixed(1)} FPS`);
      },
    });
    console.log(JSON.stringify(result,null,2));
  }finally{
    process.off("SIGINT",stop);
    process.off("SIGTERM",stop);
  }
}
main().catch((error:unknown)=>{
  console.error(error instanceof Error?error.message:String(error));
  process.exitCode=1;
});
