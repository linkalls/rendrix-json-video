import { z } from "zod";

/** Versioned v1 JSON video format. Every timeline value is a frame count. */
const integer = z.number().int().safe().positive();
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use #RRGGBB hex colors");
const label = z.string().trim().min(1).max(200);
const paragraph = z.string().trim().min(1).max(2000);
const asset = z.string().trim().min(1).max(512).refine(
  value => !value.includes("\0") && !/^\w+:/.test(value) && !value.startsWith("/") && !value.includes("\\"),
  "Use a local relative asset path",
);
const voice = z.object({src:asset, volume:z.number().min(0).max(1).default(0.85)}).strict();
const base = {
  id:z.string().regex(/^[a-zA-Z0-9_-]{1,48}$/),
  durationInFrames:integer.max(18_000),
  motion:z.enum(["none","fade","slide","scale"]).default("fade"),
  motionFrames:z.number().int().min(0).max(120).default(12),
  background:color.optional(),
  accent:color.optional(),
  caption:z.string().max(300).optional(),
  voice:voice.optional(),
};
export const sceneSchema = z.discriminatedUnion("kind", [
  z.object({...base,kind:z.literal("title"),title:label,subtitle:paragraph.optional()}).strict(),
  z.object({...base,kind:z.literal("bullets"),title:label,bullets:z.array(label).min(1).max(7)}).strict(),
  z.object({...base,kind:z.literal("quote"),quote:paragraph,attribution:label.optional()}).strict(),
  z.object({...base,kind:z.literal("image"),title:label,src:asset,description:paragraph.optional()}).strict(),
]);
export const videoSchema = z.object({
  version:z.literal(1),
  width:integer.max(8192).refine(v=>v%2===0,"Width must be even"),
  height:integer.max(8192).refine(v=>v%2===0,"Height must be even"),
  fps:integer.max(240),
  theme:z.object({
    background:color.default("#101d33"),
    foreground:color.default("#f2f5f6"),
    accent:color.default("#73d3b5"),
  }).strict().default({background:"#101d33",foreground:"#f2f5f6",accent:"#73d3b5"}),
  scenes:z.array(sceneSchema).min(1).max(100),
  music:z.object({src:asset,volume:z.number().min(0).max(1).default(0.12)}).strict().optional(),
  fonts:z.array(asset).max(8).default([]),
}).strict().superRefine((video,ctx)=>{
  let frames=0;
  const ids=new Set<string>();
  video.scenes.forEach((scene,index)=>{
    frames+=scene.durationInFrames;
    if(ids.has(scene.id))ctx.addIssue({code:"custom",path:["scenes",index,"id"],message:"Scene IDs must be unique"});
    ids.add(scene.id);
    if(scene.motion!=="none"&&scene.motionFrames>=scene.durationInFrames)
      ctx.addIssue({code:"custom",path:["scenes",index,"motionFrames"],message:"Motion must end before the scene ends"});
  });
  if(frames>36000)ctx.addIssue({code:"custom",path:["scenes"],message:"Maximum total length: 36000 frames"});
});
export type JsonVideoProject = z.infer<typeof videoSchema>;
export type JsonScene = JsonVideoProject["scenes"][number];
export function parseProject(value:unknown):JsonVideoProject { return videoSchema.parse(value); }
export function totalFrames(project:JsonVideoProject):number {
  return project.scenes.reduce((total,scene)=>total+scene.durationInFrames,0);
}
