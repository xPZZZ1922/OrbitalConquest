// Each row maps the five illustrated levels to their own horizon and centre.
// Load a sheet on first use, then cache only the rendered thumbnails.
type Row=[number,number,number[],number[]];
const small=[142,383,626,873,1115],wide=[212,550,888,1220,1560];
const sheets:Record<string,[string,Row,Row]>={
  habitat:["8fa2d704",[81,179,wide,[40,55,58,77,87]],[443,606,wide,[94,120,128,140,167]]],
  satellite:["8833ccc3",[67,185,[205,542,875,1210,1556],[62,78,94,105,110]],[418,610,[194,540,880,1208,1537],[122,130,160,165,191]]],
  extractor:["90e87b68",[54,163,small,[79,76,109,84,111]],[319,461,small,[108,132,110,134,142]]],
  generator:["90e87b68",[686,789,small,[60,66,100,112,108]],[951,1074,small,[94,120,91,117,123]]],
  farm:["e255b603",[55,145,small,[63,73,85,82,91]],[294,434,small,[93,114,105,114,139]]],
  factory:["e255b603",[652,741,small,[55,73,81,89,92]],[924,1045,small,[100,120,107,114,120]]],
  powerplant:["a1ed7dc0",[57,145,small,[58,70,83,90,90]],[314,424,small,[88,93,105,105,110]]],
  warehouse:["a1ed7dc0",[665,744,small,[45,60,66,75,79]],[914,1050,small,[86,90,110,124,133]]],
  shield:["d4d81c8e",[54,128,small,[64,63,69,70,72]],[297,394,small,[85,87,90,95,96]]],
  flak:["d4d81c8e",[661,740,small,[51,63,66,72,79]],[930,1055,small,[92,103,117,122,124]]],
  minefield:["1f3e4e2e",[54,141,small,[71,62,78,82,87]],[300,420,small,[89,98,106,119,120]]],
  missileBattery:["1f3e4e2e",[643,740,small,[83,90,92,92,97]],[903,1025,small,[96,111,115,118,122]]],
};
const pending=new Map<string,Promise<HTMLImageElement>>();
const icons=new Map<string,HTMLCanvasElement|undefined>();
export function illustration(id:string,level:number){
 const entry=sheets[id];if(!entry||!level)return;
 const n=Math.min(10,Math.max(1,Math.floor(level)))-1,key=id+n;
 if(icons.has(key))return icons.get(key);
 const [file,first,second]=entry;
 let loading=pending.get(file);
 if(!loading){
  const img=new Image();
  img.src="assets/levels/"+file+".png";
  loading=img.decode().then(()=>img);pending.set(file,loading);
 }
 icons.set(key,undefined);
 loading.then(img=>{
  const [top,y,columns,heights]=n<5?first:second,j=n%5;
  const radius=img.width>1600?151:109,h=Math.min(y-top,heights[j]);
  const canvas=document.createElement("canvas");canvas.width=radius*2;canvas.height=h;
  const ctx=canvas.getContext("2d")!;
  ctx.drawImage(img,columns[j]-radius,y-h,radius*2,h,0,0,radius*2,h);
  const pixels=ctx.getImageData(0,0,canvas.width,h);
  const data=pixels.data;
  // Key out only the background connected to the edge of the sprite.
  const stack:number[]=[];
  const visit=(p:number)=>{
   if(data[p+3]&&Math.max(data[p],data[p+1],data[p+2])<37){data[p+3]=0;stack.push(p);}
  };
  const stride=canvas.width*4;
  for(let i=0;i<stride;i+=4){visit(i);visit((h-1)*stride+i)}
  for(let y=0;y<h;y++){visit(y*stride);visit((y+1)*stride-4)}
  while(stack.length){
    const p=stack.pop()!;
    visit(p-stride);visit(p+stride);if(p%stride)visit(p-4);if((p+4)%stride)visit(p+4);
  }
  ctx.putImageData(pixels,0,0);
  icons.set(key,canvas);
 }).catch(()=>icons.delete(key));
}

const urls=new WeakMap<HTMLCanvasElement,string>();
export function levelUrl(id:string,level:number){
 const image=illustration(id,level);if(!image)return;
 if(!urls.has(image))urls.set(image,image.toDataURL());
 return urls.get(image);
}
