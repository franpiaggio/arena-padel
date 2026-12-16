import {bench} from './sideline.js';

const {round:R,ceil,min,max,abs}=Math;
const ink='#080e18', gold='#ffbf06';
const letters={
  A:[14,27,27,31,27,27,27],R:[30,27,27,30,30,27,27],E:[31,24,24,30,24,24,31],
  N:[19,27,27,31,23,23,19],P:[30,27,27,30,24,24,24],D:[30,27,27,27,27,27,30],
  L:[24,24,24,24,24,24,31],C:[15,24,24,24,24,24,15],H:[27,27,27,31,27,27,27],
  0:[14,27,27,27,27,27,14],1:[6,14,6,6,6,6,15]
};
// The type on the back wall is painted at the same resolution as the stadium.
function lettering(box,x,y,str,k,color,space=6){
 for(let i=0;i<str.length;i++)letters[str[i]].forEach((row,v)=>{
   for(let j=0;j<5;j++)if(row&(16>>j))box(x+(i*space+j+R((6-v)/3))*k,y+v*k,k,k,color);
 });
}
export function warehouse(c,l,art,rnd){
 const {box,line,poly,grad,ellipse}=art;
 const {W,H,cx,far,near,aw,bw,menu,tall,depth}=l;
 const deck=R(far-depth*.043), unit=min(1.35,H/365,bw/157);
 const roof=R(deck*(tall&&menu?.565:.355)),wall=deck-roof;
 const rail=R(deck-wall*.307),band=max(3,R(unit*4)), span=max(52,R(bw*.49));
 const col=R(bw*.637),sides=[-1,1];
 function halo(x,y,r,center,mid,edge){
  const fill=c.createRadialGradient(x,y,0,x,y,r);
  fill.addColorStop(0,center);fill.addColorStop(.35,mid);fill.addColorStop(1,edge);
  box(x-r,y-r,2*r,2*r,fill);
 }
 // Deep corrugated steel roof. The rafters converge towards the rear of the hall.
 box(0,0,W,deck,grad(0,roof,'#080d15','#273341','#131d29'));
 const vanish=roof+wall*.46;
 for(let j=-ceil(W/span*7);j<=ceil(W/span*7);j++){
  const x=cx+j*span/5;
  const end=cx+(x-cx)*vanish/(vanish-roof);
  line(x,roof,end,0,'#0b121d',j%5===0?5:2);
  line(x+2,roof,end+2,0,j%5===0?'#475565':'#293441');
 }
 for(let j=0;j<3;j++){
  const base=roof-R(j*roof*.38),t=max(5,R((.18+j*.038)*roof)),w=R(t*1.35);
  for(let x=cx-ceil(cx/(w*2))*2*w;x<W;x+=w*2){
   line(x,base-1,x+w,base-t,ink,2);line(x+w,base-t,x+2*w,base-1,ink,2);
   line(x+1,base,x+1+w,base-t,'#3a4552');
   box(x,base-t,2,t,ink);
  }
  box(0,base-t-1,W,3,ink);box(0,base,W,4,ink);box(0,base+1,W,1,'#394451');
 }
 // Rear wall with faded paint, a continuous yellow stripe and service entrances.
 box(0,roof+4,W,wall,grad(roof+4,rail,'#151e2a','#38404a','#232c35'));
 for(let x=0;x<W;x+=3)box(x,roof+4,1,wall-4,'#090d1535');
 box(0,rail,W,deck-rail,grad(rail,deck,'#111722','#202837','#0d141e'));
 for(let x=0;x<W;x+=14)box(x,rail,1,deck-rail,'#060d1b68');
 for(let i=0;i<W*wall/31;i++)box(rnd()*W,roof+5+rnd()*(wall-5),1+rnd()*5,1,rnd()<.4?'#bfc9dc0b':'#090e1812');
 box(0,rail-2,W,band+4,ink);box(0,rail,W,band,'#eda70b');
 box(0,rail,W,1,'#ffda53');box(0,rail+band-1,W,1,'#b47112');
 const winY=roof+R(wall*.145), winH=max(11,R(wall*.287)), winW=R(span*.61);
 function windowWall(x){
  const X=x-R(winW/2);
  box(X-3,winY-3,winW+6,winH+7,ink);
  box(X-2,winY-2,winW+4,winH+3,'#526073');
  box(X,winY,winW,winH,grad(winY,winY+winH,'#9db6c8','#f7f9f4','#c0d5de'));
  const rows=winH>24?4:3;
  for(let k=0;k<rows;k++)for(let i=0;i<9;i++){
   const wx=X+R(i*winW/9),y=winY+R(k*winH/rows);
   box(wx,y,ceil(winW/9),ceil(winH/rows),['#fff8de82','#4c708345','#ffffff2a','#fff6ea96'][R(rnd()*3)]);
  }
  for(let k=1;k<rows;k++)box(X,winY+R(winH*k/rows),winW,1,'#4f6577');
  for(let k=1;k<9;k++)box(X+R(winW*k/9),winY,k%3===0?2:1,winH,'#364856');
  box(X-3,winY+winH+2,winW+6,1,'#92a2ae');
  halo(x,winY+winH*.56,winW*.94,'#ffffefa6','#fffbed30','#c4ecff00');
 }
 for(const s of sides){
  for(let j=0;j<span+W;j+=span){
   if((s>0?W-cx:cx)<j+col-span)break;
   windowWall(cx+s*(col-span*.5+j));
   box(cx+s*(col+j),roof,3,wall,ink);
  }
  const x=cx+s*R(bw*.305),w=R(17*unit),h=R(24*unit);
  box(x-w/2-2,deck-h-2,w+4,h+2,ink);box(x-w/2,deck-h,w,h,'#283342');
  if(s===-1){
    for(let j=0;j<h-1;j+=3)box(x-w/2,deck-h+j,w,2,'#172230');
    box(x-w/2,deck-2,w,2,ink);continue;
  }
  box(x,deck-h,1,h,ink);box(x-3,deck-h/2,2,1,'#98a2a8');
  box(x-4,deck-h-4,8,2,'#6dc7a1');box(x-2,deck-h-4,4,1,'#d9ffe4');
  const e=x+s*(w*.5+6);
  box(e-2,deck-12,4,8,'#c92e30');box(e-1,deck-12,1,8,'#ff8551');box(e-2,deck-14,4,2,ink);
 }
 // Slanted lettering on a black fascia, positioned above the panoramic glass.
 const name=menu?'CANCHA 01':'ARENA PADEL';
 const k=menu&&bw>204&&wall>70&&!tall?2:1;
 const len=(name.length*6+1)*k,top=R(winY+winH*(menu?.5:.34)-3.5*k);
 const left=cx-R(len/2);
 box(left-7,top-5,len+14,7*k+10,ink);box(left-6,top-4,len+12,7*k+8,'#121a24');
 box(left-7,top-5,len+14,1,'#596171');
 for(let x of [left-5,left+len+4])box(x,top-2,1,7*k+4,'#606973');
 const [main,sub]=name.split(' ');
 lettering(box,left,top,main,k,'#fffdf0');lettering(box,left+(main.length+1)*6*k,top,sub,k,gold);
 box(left-3,top+7*k+2,len+6,1,gold);
 // Concrete aisle, expansion joints and bands of light on the floor.
 box(0,deck,W,H-deck,grad(deck,H,'#69717b','#414c5a','#26313f','#101725'));
 box(0,deck,W,3,'#0b1524a1');
 for(let j=-14;j<=14;j++)line(cx+j*span*.48,deck,cx+j*span*1.92,H,'#0d1a2f6e');
 for(let y=deck+10;y<H;y+=R(16+(y-deck)*.346)){
  box(0,y,W,1,'#0c1322a0');box(0,y+1,W,1,'#b6cad521')
 }
 for(let i=0;i<W*(H-deck)*.025;i++)box(rnd()*W,deck+rnd()*(H-deck),1+rnd()*4,1,rnd()<.55?'#bdc4cd13':'#00030d28');
 for(const s of sides){
  const x=cx+s*(col+span*.52),d=deck+15;
  for(let n=0;n<4;n++){
   const dx=x+s*n*span*.164;
   poly('#ffefbe24',[dx,d],[dx+s*span*.135,d],[dx+s*span*.24,d+depth*.25],[dx+s*span*.095,d+depth*.25]);
  }
 }
 // A second blue court is visible across the passage on wide screens.
 function adjacent(s){
  const ax=cx+s*R(bw*.5+aw*.287),bx=cx+s*R(aw*.5+aw*.31);
  const edge=s===1?W:0;
  if(s*(edge-ax)<9)return;
  const h=R(34*unit);
  poly(grad(far,near,'#2359a0','#153572','#102551'),[ax,far],[edge,far],[edge,near],[bx,near]);
  for(const t of [.135,.76])line(ax+(bx-ax)*t,far+depth*t,edge,far+depth*t,'#a6bfd5');
  box(min(ax,edge),far-h,abs(edge-ax),h,'#32619042');
  line(ax,far-h,edge,far-h,ink,2);line(ax,far,edge,far,ink,2);
  for(let j=0;j<12;j++)box(ax+j*s*29,far-h,1,h,'#0a1421');
  const nx=ax+(bx-ax)*.37,ny=far+depth*.37;
  box(min(nx,edge),ny-13,abs(nx-edge),13,'#0a102891');line(nx,ny-13,edge,ny-13,'#a8c2dc',2);
  for(let i=0;i<=8;i++){
   let x=ax+(bx-ax)*i/8,y=far+depth*i/8;
   line(x,y-h*(1+i/9),x,y,ink,2);line(x+1,y-h*(1+i/9),x+1,y,'#6b8498');
  }
  line(ax,far,bx,near,ink,3);line(ax,far-h,bx,near-h*17/9,ink,2);
 }
 // Riveted yellow lattice columns with wide flanges and black padded feet.
 function column(x,y,w){
  x=R(x);y=R(y);w=R(w);
  const a=x-R(w/2),b=a+w;
  const step=R(w*1.4);
  ellipse(x+2,y,1.18*w,w*.26,'#070f1e88');
  box(a-2,0,w+4,y,'#12171f9e');
  for(let i=0;i+step<=y;i+=step){
   const left=i%(2*step)===0?a+2:b-2,right=left===a+2?b-2:a+2;
   line(left,i,right,i+step,'#754215',3);
   line(left-1,i,right-1,i+step,'#f2ae10',2);
   line(left-2,i,right-2,i+step,'#ffda48');
   box(a,i,w,1,'#ad6706');
  }
  for(let side of [a,b-2]){
   box(side-1,0,5,y,'#422e19');box(side,0,3,y,'#be7912');box(side,0,2,y,'#ffbd08');box(side,0,1,y,'#ffe263');
   for(let j=4;j<y;j+=step)box(side,j,2,2,'#715013');
  }
  box(a-2,y-w*1.7,w+6,w*1.7,ink);box(a,y-w*1.65,2,w*1.65,'#343d47');
  box(a-2,y-w*1.7,w+6,2,'#505967');box(a-3,y-2,w+8,3,'#090f1a');
 }
 for(const s of sides){
  adjacent(s);
  const x=cx+s*col;
  for(let j=0;j<W;j+=span*2){
   const u=x+s*j;
   column(u,deck+5,max(7,10*unit));
   const t=R(roof*.64),d=R(roof*.39);
   for(const dir of sides){
    line(u+dir*4,t,u+dir*(d+4),t-d,'#754c18',4);
    line(u+dir*4,t-1,u+dir*(d+4),t-d-1,'#f6b311',2);
    line(u+dir*4,t-2,u+dir*(d+4),t-d-2,'#ffdb4c');
   }
  }
  // The club monogram on the hanging pennants.
  const id=R(x+s*(6+9*unit));
  box(id-10,rail-17,20,16,'#080f1b');box(id-10,rail-17,20,1,'#526071');
  box(id-10,rail-3,20,1,gold);
  const mark=['       WWW yyyy ','      WWW W  yyy','     WWWW WWW yy','    WW WW WWW yy','   WW  WW WWWyy ','  WW WWWW  W yy ',' WW    WW W     ','WW     WW W     '];
  mark.forEach((row,j)=>{for(let a=0;a<row.length;a++)if(row[a]!==' ')box(id-8+a,rail-14+j,1,1,row[a]==='y'?gold:'#fafafa')});
  // Oblique daylight through the high glass blocks.
  for(let n=0;n<3;n++){
   const pos=cx+s*(col+span*.5)+n*winW*.32, y=winY+winH*.62,len=R(wall+depth*.27);
   poly(grad(y,y+len,'#fffae928','#e2faff09','#e2faff00'),[pos-winW*.46,y],[pos-winW*.2,y],[pos-s*len*.59+9,y+len],[pos-s*len*.59-winW*.46,y+len]);
  }
  const q=tall?.125:s<0?.23:.29;
  const sideR=bw*.5+(aw-bw)*q*.5,margin=(s>0?W-cx:cx)-sideR;
  const size=min(unit*1.04,(margin-4)/68,aw*.235/68);
  if(size>.35)bench(c,R(cx+s*(sideR+size*35+3)),R(far+depth*q),size,s>0);
  if(!tall&&W*.5-aw*.5>aw*.175){
    column(cx+s*aw*.744,near-depth*.20,14*unit);
  }
 }
 function lamp(x,y,w){
  x=R(x);y=R(y);w=R(w);
  for(const i of [-1,1])box(x+i*R(.32*w),0,1,y,ink);
  box(x-w/2-2,y-3,w+4,7,ink);box(x-w/2-1,y-2,w+2,2,'#616d75');
  box(x-w/2,y,w,3,'#e8faff');box(x-w/2,y,w,2,'#fff');
  for(let j=-1;j<=1;j++)box(x+R(w/4*j),y,1,3,'#adc0c7');
  halo(x,y+2,w*1.56,'#fffdeac4','#edfcff35','#bedfff00');
  poly(grad(y,y+w*2.65,'#d8f5ff29','#e9fcff00'),[x-w/2,y+2],[x+w/2,y+2],[x+1.5*w,y+2.65*w],[x-1.5*w,y+2.65*w]);
 }
 for(let s of sides){
  lamp(cx+s*bw*.344,roof*.68,21*unit);
  lamp(cx+s*(col+span*.53),roof*.38,32*unit);
 }
 // Darken the concrete at the near end without obscuring the playing surface.
 box(0,far,W,H-far,grad(far,H,'#030a1800','#050d1d29','#050914af'));
}
