import {AbsoluteFill, AudioClip, Sequence, useCurrentFrame, useVideoConfig} from "rendrix";
import type {CSSProperties} from "react";
import type {JsonScene,JsonVideoProject} from "./schema";
import {totalFrames} from "./schema";

// The native render() call overrides width/height/fps/duration for each project.
// JSON is data, not executable user-provided TSX source.
export const config={width:1280,height:720,fps:30,durationInFrames:1};

function Slide({scene,index,count,project,localFrame}: {
  scene:JsonScene;index:number;count:number;project:JsonVideoProject;localFrame:number;
}) {
  const {width,height}=useVideoConfig();
  const color=project.theme.foreground;
  const accent=scene.accent??project.theme.accent;
  const background=scene.background??project.theme.background;
  const margin=Math.round(width*0.065);
  const big=Math.round(width*0.058);
  const normal=Math.round(width*0.029);
  const progress=scene.motion==="none"||scene.motionFrames===0?1:Math.min(1,(localFrame+1)/scene.motionFrames);
  const entrance:CSSProperties=scene.motion==="slide"?{
    opacity:progress,transform:`translateX(${(1-progress)*width*0.12}px)`
  }:scene.motion==="scale"?{
    opacity:progress,transform:`scale(${0.92+0.08*progress})`
  }:scene.motion==="fade"?{opacity:progress}:{};
  return <AbsoluteFill style={{width,height,background,color,fontFamily:"Roboto, sans-serif",overflow:"hidden",padding:margin}}>
    <div style={{position:"absolute",top:Math.round(height*.05),left:margin,fontSize:Math.round(normal*.57),
      color:accent,letterSpacing:3}}>RE N D R I X / JSON VIDEO</div>
    <div style={{position:"absolute",top:Math.round(height*.05),right:margin,fontSize:Math.round(normal*.57),
      color:accent}}>{String(index+1).padStart(2,"0")} / {String(count).padStart(2,"0")}</div>
    <div style={{position:"absolute",top:Math.round(height*.20),left:margin,right:margin,
      bottom:Math.round(height*.15),...entrance}}>
      {scene.kind==="title"&&<div>
        <div style={{width:Math.round(width*.10),height:6,background:accent,marginBottom:36}} />
        <h1 style={{fontSize:big*1.12,fontWeight:700,margin:0,lineHeight:1.22}}>{scene.title}</h1>
        {scene.subtitle&&<p style={{fontSize:normal,lineHeight:1.5,whiteSpace:"pre-wrap",marginTop:36}}>{scene.subtitle}</p>}
      </div>}
      {scene.kind==="bullets"&&<div>
        <h2 style={{fontSize:big*.79,margin:"0 0 34px",color:accent}}>{scene.title}</h2>
        {scene.bullets.map((bullet,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:18,
          marginBottom:Math.round(height*.037)}}>
          <span style={{width:13,height:13,background:accent}} />
          <span style={{fontSize:normal,lineHeight:1.35}}>{bullet}</span>
        </div>)}
      </div>}
      {scene.kind==="quote"&&<div>
        <div style={{fontSize:big*1.3,color:accent,lineHeight:1}}>“</div>
        <p style={{fontSize:big*.75,lineHeight:1.45,margin:"14px 0 24px"}}>{scene.quote}</p>
        {scene.attribution&&<p style={{fontSize:normal*.7,color:accent}}>{scene.attribution}</p>}
      </div>}
      {scene.kind==="image"&&<div style={{display:"flex",gap:34,height:"94%"}}>
        <img src={scene.src} alt="" style={{width:"48%",height:"100%",objectFit:"cover",borderRadius:12}} />
        <div style={{flex:1}}>
          <h2 style={{fontSize:big*.7,lineHeight:1.3,margin:0}}>{scene.title}</h2>
          {scene.description&&<p style={{fontSize:normal*.8,lineHeight:1.5,marginTop:26}}>{scene.description}</p>}
        </div>
      </div>}
    </div>
    {scene.caption&&<div style={{position:"absolute",left:margin,right:margin,
      bottom:Math.round(height*.075),background:"#263a50",padding:12,
      fontSize:normal*.72,textAlign:"center"}}>{scene.caption}</div>}
    <div style={{position:"absolute",left:margin,right:margin,bottom:Math.round(height*.033),height:5,
      background:"#374b63"}}>
      <div style={{height:5,width:`${100*(localFrame+1)/scene.durationInFrames}%`,background:accent}} />
    </div>
  </AbsoluteFill>;
}

/** Every frame can be generated independently, deterministically. */
export default function JsonVideoComposition({project}:{project:JsonVideoProject}) {
  const frame=useCurrentFrame();
  const frames=totalFrames(project);
  let cursor=0;
  const sections=project.scenes.map((scene,index)=>{
    const from=cursor;
    cursor+=scene.durationInFrames;
    return <Sequence key={scene.id} from={from} durationInFrames={scene.durationInFrames} layout="none">
      <Slide scene={scene} index={index} count={project.scenes.length} project={project}
        localFrame={frame-from} />
      {scene.voice&&<AudioClip src={scene.voice.src} durationInFrames={scene.durationInFrames}
        volume={scene.voice.volume} />}
    </Sequence>;
  });
  return <>{sections}{project.music&&<AudioClip src={project.music.src} durationInFrames={frames}
    volume={project.music.volume} fadeInFrames={8} fadeOutFrames={8} />}</>;
}
