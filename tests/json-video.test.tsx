import {test,expect} from "bun:test";
import {mkdtemp,rm,symlink} from "node:fs/promises";
import {resolve,join} from "node:path";
import {parseProject,totalFrames} from "../src/schema";
import {loadProject} from "../src/loader";
import {renderJsonFile} from "../src/index";
import {frameData} from "rendrix";
import Composition,{config} from "../src/composition";

const valid=()=>({
  version:1 as const,width:640,height:360,fps:30,
  scenes:[
    {id:"a",kind:"title" as const,title:"Hello <script>alert(1)</script>",subtitle:"World",durationInFrames:4,motion:"fade",motionFrames:2},
    {id:"b",kind:"bullets" as const,title:"Next",bullets:["First","Second"],durationInFrames:3,motion:"none"},
  ],
});

test("JSON validation and exact total frame count",()=>{
  const parsed=parseProject(valid());
  expect(totalFrames(parsed)).toBe(7);
  expect(parsed.theme.background).toBe("#101d33");
  expect(parsed.scenes[0].motion).toBe("fade");
});

test("rejects duplicate IDs, unsupported fields, escaped files and bad transition durations",()=>{
  const duplicate=valid();duplicate.scenes[1].id="a";
  expect(()=>parseProject(duplicate)).toThrow();
  expect(()=>parseProject({...valid(),secret:"ignored"})).toThrow();
  expect(()=>parseProject({...valid(),music:{src:"../private.mp3"}})).not.toThrow(); // Root containment is validated at loading.
  expect(()=>parseProject({...valid(),scenes:[{id:"bad",kind:"title",title:"X",durationInFrames:5,motion:"slide",motionFrames:5}]})).toThrow();
  expect(()=>parseProject({...valid(),width:641})).toThrow();
  expect(()=>parseProject({...valid(),fps:0})).toThrow();
});

test("scene frame boundaries and HTML escaping remain deterministic",()=>{
  const project=parseProject(valid());
  const settings={...config,width:640,height:360,durationInFrames:7};
  const first=frameData(Composition,settings,0,{project}).html;
  const firstRepeat=frameData(Composition,settings,0,{project}).html;
  const second=frameData(Composition,settings,4,{project}).html;
  expect(first).toBe(firstRepeat);
  expect(first).toContain("Hello &lt;script&gt;alert(1)&lt;/script&gt;");
  expect(first).not.toContain("<script>alert(1)</script>");
  expect(second).toContain("First");
  expect(second).not.toContain("Hello &lt;script&gt;");
});

test("loader rejects missing assets and paths escaping the JSON root",async()=>{
  const dir=await mkdtemp(resolve("artifacts/json-unit-"));
  const file=join(dir,"video.json");
  try{
    await Bun.write(file,JSON.stringify({...valid(),music:{src:"../outside.mp3"}}));
    await expect(loadProject(file)).rejects.toThrow("escapes");
    await Bun.write(file,JSON.stringify({...valid(),music:{src:"missing.mp3"}}));
    await expect(loadProject(file)).rejects.toThrow("Missing asset");
    // A local symlink must never bypass root containment.
    const outside=resolve("examples/explainer.json");
    await symlink(outside,join(dir,"escape.txt"));
    await Bun.write(file,JSON.stringify({...valid(),music:{src:"escape.txt"}}));
    await expect(loadProject(file)).rejects.toThrow("symlink escapes");
    await Bun.write(file,JSON.stringify(valid()));
    const loaded=await loadProject(file);
    expect(loaded.durationInFrames).toBe(7);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test.skipIf(!process.env.RENDRIX_ENGINE)("native CPU MP4 export from JSON with verified duration",async()=>{
  const dir=await mkdtemp(resolve("artifacts/json-native-"));
  const input=join(dir,"video.json"),out=join(dir,"result.mp4");
  try{
    await Bun.write(input,JSON.stringify(valid()));
    const result=await renderJsonFile({input,out,engine:process.env.RENDRIX_ENGINE,overwrite:false});
    expect(result.backend).toBe("cpu");
    expect(result.frames).toBe(7);
    expect(result.probe.streams[0].nb_read_frames).toBe("7");
    expect(await Bun.file(out).exists()).toBe(true);
  }finally{await rm(dir,{recursive:true,force:true});}
},90000);
