// 68 × 35 sideline vignette. The origin sits on the floor between the feet.
const swatch={
  '#':'#0a101b', 'x':'#131d2a', 's':'#223041', 'b':'#344961', 'd':'#536e89',
  'a':'#7992a3', 'g':'#aac0c9', 'w':'#f4edd8', 'h':'#412a2d', 'r':'#794237',
  'c':'#ac5e42', 't':'#db8a57', 'f':'#f7be84', 'y':'#ffbf06', 'o':'#c5760c',
  'u':'#fff2a7', 'm':'#263e5b', 'j':'#35597f', 'k':'#5684a2', 'p':'#93bcc8',
  '_':'#080d17a8', '~':'#11192380'
};
function makeBench(training){
  const dots=Array.from({length:35},()=>Array(68).fill(' '));
  function block(x,y,w,h,col){
    for(let k=0;k<h;k++)dots[y+k].fill(col,x,x+w);
  }
  function sprite(x,y,rows){
    rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++)if(row[i]!==' ')dots[y+j][x+i]=row[i];
    });
  }
  // Ground contact, bolted runners, three pressed-steel seats.
  block(4,30,57,2,'~');block(8,31,58,2,'_');block(16,33,48,1,'~');
  block(5,25,53,3,'#');block(5,25,53,1,'b');
  for(const x of [5,56]){
    block(x,13,4,17,'#');block(x+1,14,1,16,'b');block(x-1,29,6,2,'#');
    block(x-1,29,5,1,'s');block(x+1,24,1,1,'a');
  }
  for(const x of [2,22,42]){
    block(x+1,12,17,10,'#');block(x,13,19,7,'#');
    block(x+1,13,17,6,'s');block(x+2,13,15,1,'d');
    block(x+1,14,17,1,'o');block(x+2,14,15,1,'y');
    block(x+2,16,15,3,'x');block(x+3,16,13,1,'s');
    block(x+2,20,18,2,'b');block(x+3,20,17,1,'d');
  }
  block(3,22,60,3,'#');block(4,22,58,1,'y');block(4,23,58,1,'o');
  block(2,13,1,6,'b');block(3,13,1,1,'g');
  // Hoodie, dark jeans and a high ponytail. Hands folded over the knee.
  if(!training)sprite(4,0,[
    '       ###',
    '      #hrr# ###',
    '      #rhc##hrr##',
    '      #hh#hrrchhh#',
    '       ##hrchhhhhh#',
    '      #h#hhhhrctft#',
    '      #hhhhhhtfff#',
    '      #hhh#cttft#t#',
    '     #rhh##ccttfttt#',
    '     #hh# #hrctft##',
    '     #hh###rrctft#',
    '     #h#bg#ttcc##',
    '     ##bapbbtr#a#',
    '      #bgadbs#dm#',
    '     #dkjkkjmgdmj#',
    '     #kjjkjjbgjmb#',
    '    #bjkjjjmbgjmb#',
    '    #bjjkjsjbdjms#',
    '    #bjmkjmsbdjmsb#',
    '    #sjjkjjjmdmm#td#',
    '    #smmbajjjbb#ctff#',
    '    #xssmbbag#tfftc##',
    '    #sxbbssmg#ctfc#',
    '     ###sbbssssmbbs#',
    '       #xsbs####sbdb#',
    '        #sbs#  #xsb#',
    '        #sbs#  #xsb#',
    '        #xbb# #xss#',
    '        #xsb# #xsb#',
    '        #xsb# #xbb#',
    '        #sgg# #saa##',
    '        #wwaw##ggdag#',
    '        #gdggww##saa#',
    '        #gwwwww#',
    '         ######'
  ]);
  // Leaning spectator in a club cap. The lower hands interlock between knees.
  if(!training)sprite(23,4,[
    '            #####',
    '          ##sbbbs#',
    '         #ssbbdxsx#',
    '         #sbbxsxyx#',
    '         #xxxxyyyyyyy#',
    '        ##hhhrccoo##',
    '        #h#rctrttc#',
    '      ###hhcctrtrt#',
    '    ##bsx#hrrcttttf#',
    '   #bdssbx#rhccttr#',
    '  #bssxxss#thhrrch#',
    '  #sssbbsxxct#hhh#',
    ' #dsxbdbbsxxc####',
    ' #bsxbsbsxxsx#bss#',
    ' #bssxsssxxsx#dss#',
    ' #ssxxsabbsxb#yyo#',
    ' #syyoxcttr##sctc#',
    ' #xxsxccttt#scttr#',
    ' #sxsb#rcttf#ttr#',
    ' #ssssb#rcttftrbb#',
    '  #bsxx#rccttfdsss#',
    '   #bss##rtttc#xxs#',
    '   #jjs# #cftc#xxs#',
    '   #sbs#  #rr# #xs#',
    '   #sbs#       #bs#',
    '   #sxs#       #ssb#',
    '   #bds#       #jja##',
    '   #gdax##     #gdaaw#',
    '   #sbgdgw#    #sbbgw#',
    '   #awwwww#     #####',
    '    ######'
  ]);
  if(training){
    // Folding trolley and the coach's basket of practice balls.
    sprite(7,3,[
      '     ######              ',
      '    #gaaaad#             ',
      '    #b####b#     ##      ',
      '    #b    #  ####uy#     ',
      '   ##b# ### #uy#uyy##    ',
      '  #uyy#uyy##uyy#yy#uy#   ',
      ' #uyy#uyy#uyy#uyy#uyy#  ',
      '########################',
      '#agggggggggggggggggggga#',
      ' #bxxxxxsssxxxxxxxsxxb#',
      ' #dsbbbabbbbabbbabbbbd#',
      ' #dsxxxb####bxxxbxxsbd#',
      ' #bssxxb#yy#bxxxbxsbbd#',
      '  #bxxxb####bxxxbxxdb#',
      '  #bxxxxxxxxxxxxxxxdx#',
      '  #daaaaaaaaaaaaaaaad#',
      '   ##################',
      '    #d#          #g#',
      '     #d#        #g#',
      '      #b#      #a#',
      '       #d#    #g#',
      '        #b#  #a#',
      '          #gg#',
      '        #g#  #d#',
      '       #a#    #b#',
      '      #a#      #b#',
      '     #g#        #b#',
      '    #g#          #d#',
      '   #a#            #b#',
      '  ####            ####',
      '  #da#            #da#',
      '  ####            ####'
    ]);
    sprite(34,11,[
     '  #######',' #pggpgg##',' #appppgg#',' #aappagg#',
     ' #ggppagg#',' #ggppaaa#',' #gpggdba#',' #apggd#b#',
     ' #apggd# #',' #gpggd#',' #ppaaa#',' #pgggg#','  #####'
    ]);
  }
  // Padded bag with a loop handle and a cool metal water bottle.
  sprite(44,22,[
    '       #####',
    '      #bdab#',
    '      #x##sx#',
    '   ###x####x###',
    '  #bdbssbbssxbd#',
    ' #bssyybbbbbbbbs#',
    ' #bxoyysxxxxxxyxs#',
    ' #ssyysxbsssxxyxb#',
    ' #xyysxsbbbsxxyxs#',
    ' #xoo#xsxssxxxo##',
    '  #xxxxxxxxxxxxx#',
    '   #############'
  ]);
  sprite(62,23,[
    ' ##',
    ' yy',
    ' #o',
    '#pg#',
    '#bw#',
    '#dg#',
    '#sx#',
    '#bd#',
    '#ba#',
    '#ss#',
    ' ##'
  ]);
  const runs=[];
  dots.forEach((row,j)=>{
    for(let i=0;i<68;){
      let n=i+1;while(n<68&&row[n]===row[i])n++;
      const color=swatch[row[i]];
      if(color)runs.push([i-34,n-34,j-35,color]);
      i=n;
    }
  });
  return runs;
}
const spectators=makeBench(false),practice=makeBench(true);
export function bench(c,x,y,scale=1,flip=false){
  const pixels=flip?practice:spectators;
  c.save();
  c.translate(x,y);
  c.scale(flip?-1:1,1);
  // Round shared edges once so narrow seams never appear at fractional scales.
  const limit=Math.floor(34*scale);
  const edges=Array.from({length:70},(_,i)=>Math.sign(i-35)*Math.min(limit,Math.round(Math.abs(i-35)*scale)));
  edges[0]=-Math.floor(35*scale);
  for(const [left,right,row,col] of pixels){
    const l=edges[left+35],w=edges[right+35]-l;
    const top=edges[row+35],h=edges[row+36]-top;
    if(w>0&&h>0){
      c.fillStyle=col;
      c.fillRect(l,top,w,h);
    }
  }
  c.restore();
}
