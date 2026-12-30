// Corps en 3D que l’on fait tourner : <corps-3d>. Deux usages, sans bibliothèque (WebGL) :
//  – corps entier (bodyMap, secure-app.js) : toucher une zone « clique » la même zone de la silhouette à plat ;
//  – schéma agrandi d’une zone (data-zoom, posé par corps.js) : toucher un muscle, un tendon ou un os « clique » l’endroit du dessin à plat.
// Les dessins à plat gardent seuls l’état du choix et restent disponibles (bouton « À plat », lecteur d’écran, appareil sans 3D, impression).
// Forme, zones et muscles : corps3d-modele.js, fabriqué par tests/modele3d.html.
(() => {
  const { ZONE_INDEX } = window.SuiviCalc;
  const ZONES = [...ZONE_INDEX.keys()];
  const ZONE_ID = new Map(ZONES.map((id, index) => [id, index]));
  const { pieces: PIECES } = window.SuiviCorpsModele;
  const LEG = /^(cuisse|genou|tibia|cheville|pied|ischio|mollet|talon)$/;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // ——— Forme : la moitié gauche est dans le fichier, la droite est son miroir. Lue une seule fois par page ———
  // points : 9 nombres par triangle (cm). gpu : 20 octets par sommet (position, bord de zone ; direction ; zone et 3 muscles proches ; ombre).
  // Le fichier est rangé par tests/modele3d-ranger.js : de triangle en triangle, chaque point est deviné et seul l’écart est écrit.
  function unfold(P, T, data) {
    const pos = new Int16Array(P * 3), dir = new Int8Array(P * 3), shade = new Uint8Array(P), edge = new Uint8Array(P), tri = new Uint16Array(T * 3), zone = new Uint8Array(T), near = new Uint8Array(T * 3);
    const reader = (text) => { let i = 0; return () => { const v = text.charCodeAt(i) - 35; i += 1; if (v < 20000) return v; i += 2; return (text.charCodeAt(i - 2) - 35) * 4096 + text.charCodeAt(i - 1) - 35; }; };
    const { t: step, x, y, z, d, o, b, q, m } = Object.fromEntries(Object.entries(data).map(([name, text]) => [name, reader(text)]));
    const gap = (next) => { const v = next(); return v & 1 ? -(v + 1) / 2 : v / 2; };
    let [count, made] = [0, 0];
    const point = (code, u, v, w) => {
      if (code) return count + 1 - code;
      const p = count;
      count += 1;
      [x, y, z].forEach((next, i) => { pos[p * 3 + i] = gap(next) + (u < 0 ? 0 : pos[u * 3 + i] + pos[v * 3 + i] - pos[w * 3 + i]); });
      for (let i = 0; i < 3; i += 1) dir[p * 3 + i] = gap(d) + (u < 0 ? 0 : (dir[u * 3 + i] + dir[v * 3 + i]) >> 1);
      shade[p] = gap(o) + (u < 0 ? 0 : (shade[u] + shade[v]) >> 1);
      edge[p] = b();
      return p;
    };
    const add = (u, v, w, from) => {
      const t = made;
      made += 1;
      tri.set([u, v, w], t * 3);
      zone[t] = (q() || zone[from] + 1) - 1;
      for (let i = 0; i < 3; i += 1) near[t * 3 + i] = (m() || near[from * 3 + i] + 1) - 1;
      return t;
    };
    const gates = [];
    while (made < T) {
      const u = point(step(), -1), v = point(step(), -1), w = point(step(), -1), first = add(u, v, w, -1);
      gates.push([v, u, w, first], [w, v, u, first], [u, w, v, first]);
      while (gates.length) {
        const [a, c, e, from] = gates.pop(), code = step();
        if (code === 1) continue;
        const p = point(code, a, c, e), t = add(a, c, p, from);
        gates.push([p, c, a, t], [a, p, c, t]);
      }
    }
    return { pos, dir, shade, edge, tri, zone, near };
  }
  let mesh = null;
  function build() {
    if (mesh) return mesh;
    const { points: P, triangles: T, zones, data } = window.SuiviCorpsModele;
    const { pos, dir, shade, edge, tri, zone: zoneOf, near } = unfold(P, T, data);
    const names = zones.split(' ');
    const left = names.map((id) => ZONE_ID.get(id) ?? 0);
    const right = names.map((id) => ZONE_ID.get(id.replace(/_g$/, '_d')) ?? 0);
    const points = new Float32Array(T * 18);
    const owner = new Uint8Array(T * 2);
    const gpu = new DataView(new ArrayBuffer(T * 6 * 20));
    let v = 0;
    for (const mirror of [1, -1]) for (let t = 0; t < T; t += 1) {
      const zone = (mirror > 0 ? left : right)[zoneOf[t]];
      owner[v / 3] = zone;
      for (let corner = 0; corner < 3; corner += 1, v += 1) {
        const p = tri[t * 3 + corner];
        for (let axis = 0; axis < 3; axis += 1) {
          const sign = axis ? 1 : mirror;
          const place = sign * pos[p * 3 + axis];
          points[v * 3 + axis] = place / 150;
          gpu.setInt16(v * 20 + axis * 2, place, true);
          gpu.setInt8(v * 20 + 8 + axis, sign * dir[p * 3 + axis]);
          gpu.setUint8(v * 20 + 13 + axis, near[t * 3 + axis]);
        }
        gpu.setInt16(v * 20 + 6, edge[p], true);
        gpu.setUint8(v * 20 + 12, zone);
        gpu.setUint8(v * 20 + 16, shade[p]);
      }
    }
    mesh = { points, owner, gpu: gpu.buffer, count: T * 6 };
    return mesh;
  }

  // ——— Dessin ———
  const VERTEX = `attribute vec4 p;attribute vec4 n;attribute vec4 q;attribute float o;uniform vec4 turn;uniform vec3 aim;uniform vec2 view;uniform vec4 A[${PIECES.length}];uniform vec4 B[${PIECES.length}];uniform float tint[${ZONES.length}];
    varying vec4 a1;varying vec4 b1;varying vec4 a2;varying vec4 b2;varying vec4 a3;varying vec4 b3;varying vec4 vp;varying vec4 vm;
    void main(){vec3 w=p.xyz/150.,d=w-aim;float x=d.x*turn.x+d.z*turn.y,z=d.z*turn.x-d.x*turn.y;gl_Position=vec4(x*view.x,(d.y*turn.z-z*turn.w)*view.y,-(d.y*turn.w+z*turn.z)*.0055,1.);
     int i=int(q.y+.5),j=int(q.z+.5),k=int(q.w+.5);a1=A[i];b1=B[i];a2=A[j];b2=B[j];a3=A[k];b3=B[k];vp=vec4(w,o*.9+2.*tint[int(q.x+.5)]);vm=vec4(n.xyz,p.w);}`;
  // Chaque point garde le muscle le mieux placé (best) et le suivant (second) : leur écart dessine la séparation.
  const FRAGMENT = `precision highp float;varying vec4 a1;varying vec4 b1;varying vec4 a2;varying vec4 b2;varying vec4 a3;varying vec4 b3;varying vec4 vp;varying vec4 vm;
    uniform vec4 turn;uniform vec3 pick;uniform vec4 hotA[4];uniform vec4 hotB[4];uniform float clip;uniform float top;uniform float arms;uniform float side;uniform float foc;uniform float px;uniform float whole;uniform float grey;
    float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
    vec3 rot(vec3 v){float x=v.x*turn.x+v.z*turn.y,z=v.z*turn.x-v.x*turn.y;return vec3(x,v.y*turn.z-z*turn.w,v.y*turn.w+z*turn.z);}
    float wide(float t,float l,float r,float h){if(h>.5&&h<1.5)return mix(1.12,.42,smoothstep(.25,1.,t));if(h>2.5||l<r*2.4)return 1.;return mix(.36,1.,pow(max(sin(3.1416*clamp(t,.02,.98)),0.),.65));}
    vec3 m,mn,off,sd;float best=-9.,second=-9.,kind=0.,kind2=-1.,sh=0.,T=0.,C=0.,U=0.,L=1.,W=1.,near=9.,id=-1.;
    void piece(vec4 a,vec4 b){float w=fract(a.w)*20.,me=floor(a.w),k=floor(b.w/10.+.01),h=floor(b.w-k*10.+.5);vec3 d=b.xyz-a.xyz,o=m-a.xyz;float t=clamp(dot(o,d)/dot(d,d),0.,1.),l=length(d);
     float r=w*(k>.5&&k<1.5&&l>w*2.?mix(.78,1.12,pow(abs(2.*t-1.),2.)):wide(t,l,w,h));vec3 g=o-d*t;g-=mn*clamp(dot(g,mn),-1.3,1.3);float e=length(g),s=1.-e/r;if(k<.5)near=min(near,e-r);s+=k<.5?.2:s>0.?.5:0.;
     if(s>best){second=best;kind2=kind;best=s;id=me;kind=k;sh=h;T=t;L=l;W=w;off=g/r;sd=normalize(cross(d+vec3(0.,1e-4,0.),mn));C=dot(o,sd);U=C/r;}else if(s>second){second=s;kind2=k;}}
    void main(){float ax=abs(vp.x),sg=vp.x<0.?-1.:1.,arm=vp.y>123.6?13.2+(138.5-vp.y)*.33:18.1+(123.6-vp.y)*.35;
     if(vp.y>top)discard;if(clip!=0.&&(vp.x*clip<.05||ax>arm&&vp.y>84.))discard;if(arms>.5&&vp.y>84.&&ax>arm)discard;
     float level=floor(vp.w*.5),open=(vp.w-2.*level)/.9;vec3 n=normalize(rot(vm.xyz)),flat0=n;if(n.z<0.&&(clip+arms!=0.||top<200.)){gl_FragColor=vec4(.55,.36,.33,1.);return;}
     m=vec3(ax,vp.yz);mn=normalize(vec3(vm.x*sg,vm.yz));piece(a1,b1);piece(a2,b2);piece(a3,b3);
     float e=kind>1.5&&kind2>1.5?best:min(best,(best-second)*1.5),along=T*L;U=clamp(U,-1.,1.);
     float grain=noise(m.xy*2.3+m.z*1.7),deep=1.-smoothstep(.2,2.2,near);vec3 c=mix(vec3(.88,.77,.70),vec3(.60,.25,.22),deep*.62)*(.95+.1*grain),bg=c,tilt=vec3(0.);float gloss=.10,tight=22.;
     if(best>0.){
      if(kind<.5){float ph=sh>1.5&&sh<2.5?abs(C)*2.3+along*1.5:sh<1.5?U*W*2.6:C*2.6,warp=noise(vec2(ph*.35,along*.16))*2.4,f1=sin(ph*2.2+warp),f2=sin(ph*5.3+warp*2.+noise(vec2(ph,along*.4))*2.),bun=noise(vec2(ph*.55+7.,along*.05)),fine=1.-smoothstep(.10,.32,px);
       c=mix(vec3(.60,.13,.12),vec3(.83,.29,.24),.35+.5*bun)*(1.+.07*f1+.055*f2*fine);c=mix(c,vec3(.93,.72,.66),.16*smoothstep(.55,1.,f2)*fine);
       float en=sh>2.5?9.:min(T,1.-T)*L,ten=(1.-smoothstep(.3,max(1.2,L*.13),en+.7*noise(vec2(ph*1.6,3.))-.2))*step(W*1.6,L)*(1.-smoothstep(3.8,5.2,W));if(sh>.5&&sh<1.5)ten*=step(.5,T);
       if(sh>2.5&&sh<3.5){float b=1.;for(int j=0;j<3;j++)b=min(b,abs(m.y-(118.-6.*float(j))-.9*(noise(vec2(ax*.55+float(j)*9.,sg*3.))-.5)));float mid=smoothstep(86.,90.,m.y)*(1.-smoothstep(114.,118.5,m.y));ten=max(ten,(1.-smoothstep(.10,.38,b))*.8*(1.-smoothstep(5.2,6.4,ax)));ten=max(ten,(1.-smoothstep(.18,.50,ax+.12*noise(vec2(m.y,1.))))*mid);}
       if(sh>1.5&&sh<2.5&&L>12.)ten=max(ten,.55*(1.-smoothstep(.05,.22,abs(C)))*smoothstep(.12,.3,T)*(1.-smoothstep(.6,.85,T)));
       c=mix(c,vec3(.90,.86,.80)*(1.+.05*f2*fine),ten*.88);tilt=sd*(U*.42+.10*cos(ph*2.2+warp)+.10*cos(ph*5.3+warp*2.)*fine);gloss=.20;tight=30.;
      }else if(kind<1.5){float w=noise(vec2(C*3.,along*.25))*1.5,f=sin(C*13.+w),g=sin(C*5.+w*1.7),fine=1.-smoothstep(.08,.28,px);
       c=vec3(.93,.91,.86)*(.97+.03*g+.035*f*fine);c=mix(c,vec3(.80,.73,.66),.28*smoothstep(.55,1.,-f)*fine);c=mix(c,vec3(.97,.98,1.),.3*(1.-abs(U)));c=mix(bg,c,smoothstep(.5,.72,best)*.96+.02);tilt=sd*(U*.42*smoothstep(.5,.8,best)+.09*cos(C*13.+w)*fine);gloss=.17;tight=34.;
      }else{float p1=noise(m.xy*1.1+m.z),p2=noise(m.xy*7.+m.zy*3.);c=mix(vec3(.90,.79,.58),vec3(.97,.90,.74),.35+.65*p1)*(.96+.07*p2);c=mix(c,vec3(.62,.46,.30),.35*smoothstep(.80,.97,p2)*(1.-smoothstep(.06,.2,px)));
       c=mix(bg,c,smoothstep(.5,.68,best)*(m.y>143.?.6:1.));tilt=off*(m.y>143.?.12:.5);gloss=.14;tight=14.;}
      c*=mix(kind<.5?.42:.74,1.,smoothstep(0.,kind<.5?.16:.14,kind<.5?e:min(e,(best-second)*1.2)));
     }else c*=mix(.62,1.,smoothstep(0.,.35,.05-best));
     float on=0.;if(side==0.||sg==side){if(best>0.&&(abs(id-pick.x)<.5||abs(id-pick.y)<.5||abs(id-pick.z)<.5))on=1.;
      for(int j=0;j<4;j++)if(hotA[j].w>0.){vec3 d=hotB[j].xyz-hotA[j].xyz,o=m-hotA[j].xyz;vec3 g=o-d*clamp(dot(o,d)/dot(d,d),0.,1.);g-=mn*clamp(dot(g,mn),-2.5,2.5);on=max(on,1.-smoothstep(hotA[j].w*.92,hotA[j].w,length(g)));}}
     if(on>0.)c=mix(c,mix(vec3(.05,.24,.62),vec3(.32,.66,1.),clamp(dot(c,vec3(.33))*1.25,0.,1.)),on);
     if(whole>.5){float head=smoothstep(143.,147.,vp.y);c=mix(c,vec3(.90,.88,.87),head);tilt*=.6*(1.-head);if(grey>.5)c=mix(vec3(.84,.83,.83),vec3(dot(c,vec3(.33))),.28);
      vec3 mark=level<1.5?vec3(.12,.45,.92):level<2.5?vec3(.98,.68,.38):level<3.5?vec3(.92,.42,.20):vec3(.76,.10,.09);if(level>.5)c=mix(c,mark,level<1.5?.68:.88);c=mix(c,c*.7,smoothstep(.55,.95,vm.w)*.45);}
     tilt.x*=sg;n=normalize(n+rot(tilt));float light=.44+.13*n.y+.52*max(0.,dot(n,normalize(vec3(-.4,.55,.75))))+.16*max(0.,dot(n,normalize(vec3(.8,.1,.35))));light*=min(1.,open*1.12);
     c=c*light+vec3(1.,.97,.94)*pow(max(0.,dot(n,normalize(vec3(-.22,.38,1.)))),tight)*gloss;if(foc!=0.)c=mix(c,vec3(.80,.78,.77)*(.55+.5*light),.72*smoothstep(.6,2.2,-vp.x*foc));c*=1.-.42*pow(1.-max(0.,flat0.z),3.);gl_FragColor=vec4(c,1.);}`;

  // Largeur et note d’un muscle en un point : même calcul que « piece » dans le dessin.
  const step = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const apart = (a, b, p, n, slack) => { const d = add(b, a, -1), o = add(p, a, -1), t = Math.min(1, Math.max(0, dot(o, d) / (dot(d, d) || 1))), g = add(o, d, -t), c = Math.min(slack, Math.max(-slack, dot(g, n))); return { t, l: Math.hypot(...d), far: Math.hypot(...add(g, n, -c)) }; };
  function score([k, shape, , , a, b, w], p, n) {
    const { t, l, far } = apart(a, b, p, n, 1.3);
    const s = 1 - far / (w * (k === 1 && l > w * 2 ? 0.78 + 0.34 * (2 * t - 1) ** 2 : shape === 1 ? 1.12 - 0.7 * step(0.25, 1, t) : shape > 2 || l < w * 2.4 ? 1 : 0.36 + 0.64 * Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, t))) ** 0.65));
    return s + (k ? (s > 0 ? 0.5 : 0) : 0.2);
  }
  // Repère posé sur la peau du modèle (point le plus proche).
  function onSkin(p) { const { points } = build(); let [best, at] = [1e9, 0]; for (let i = 0; i < points.length / 2; i += 3) { const d = (points[i] - p[0]) ** 2 + (points[i + 1] - p[1]) ** 2 + (points[i + 2] - p[2]) ** 2; if (d < best) { best = d; at = i; } } return [points[at], points[at + 1], points[at + 2]]; }

  // Endroits d’une zone sur le modèle : [{ id, side, ids (muscles dessinés), hot (surfaces sans dessin propre) }]. Table dans corps.js (SPOTS_3D).
  const known = new Map();
  function targets(key) {
    if (known.has(key)) return known.get(key);
    const table = window.SuiviCorps.SPOTS_3D[key];
    const list = window.SuiviCorps.spotsOf(key).filter((spot) => spot.shape).map(({ id, label }) => {
      const parts = [].concat(table[label] || []);
      const names = parts.filter((part) => typeof part === 'string');
      return {
        id, label, side: names.includes('>') ? 1 : names.includes('<') ? -1 : 0,
        ids: names.filter((name) => !'<>'.includes(name)).map((name) => PIECES.findIndex((piece) => piece[2] === name)),
        hot: parts.filter((part) => part.at).map(({ at, to = at, r }) => { const a = onSkin(at); let b = onSkin(to); if (Math.hypot(...add(a, b, -1)) < 0.2) b = add(b, [0, 0.2, 0.2]); return { a, b, r }; }),
      };
    });
    known.set(key, list);
    return list;
  }
  // Endroit touché : d’abord les surfaces sans dessin propre, puis le muscle dessiné, sinon le plus proche (4 cm au plus).
  function spotAt(key, point, normal) {
    const p = [Math.abs(point[0]), point[1], point[2]], n = [normal[0] * (point[0] < 0 ? -1 : 1), normal[1], normal[2]], sg = point[0] < 0 ? -1 : 1;
    const list = targets(key).filter((spot) => !spot.side || spot.side === sg);
    let [best, found] = [0, null];
    list.forEach((spot) => spot.hot.forEach(({ a, b, r }) => { const s = 1 - apart(a, b, p, n, 2.5).far / r; if (s > best) { best = s; found = spot; } }));
    if (found) return found;
    let id = -1; best = 0;
    PIECES.forEach((piece, i) => { const s = score(piece, p, n); if (s > best) { best = s; id = i; } });
    found = list.find((spot) => spot.ids.includes(id));
    if (found) return found;
    best = 4;
    list.forEach((spot) => { [...spot.hot, ...spot.ids.map((i) => ({ a: PIECES[i][4], b: PIECES[i][5], r: PIECES[i][6] }))].forEach(({ a, b, r }) => { const far = apart(a, b, p, n, 0).far - r; if (far < best) { best = far; found = spot; } }); });
    return found;
  }

  const FRAMES = { tout: [82.5, 87], haut: [124, 45], bas: [47, 50] }; // corps entier : hauteur visée, demi-hauteur montrée
  // Vues proposées sur un schéma agrandi : nom, rotation et inclinaison (côté gauche du joueur ; la rotation s’inverse à droite).
  const FRONT = ['Devant', 0, 0], BACK = ['Derrière', Math.PI, 0], OUT = ['Extérieur', -Math.PI / 2, 0], IN = ['Intérieur', Math.PI / 2, 0], UNDER = ['Dessous', 0, -1.35], ABOVE = ['Dessus', 0, 0.9];
  const VIEWS = { main: [['Paume', Math.PI / 2, -0.72], ['Dos de la main', -Math.PI / 2, 0.72]], pied: [ABOVE, UNDER, OUT, IN], talon: [OUT, BACK, IN, UNDER], cheville: [OUT, IN, FRONT, BACK], tete: [FRONT, ['De côté', -Math.PI / 2, 0], BACK], ...Object.fromEntries(['poitrine', 'ventre', 'hautdos', 'basdos'].map((key) => [key, [FRONT, OUT, BACK].map(([name, ...turn]) => [name === 'Extérieur' ? 'De côté' : name, ...turn])])) };
  const TWO_SIDED = /^(tete|epaule|bras|genou|cheville)$/;
  let behind = false; // zone touchée de dos : son schéma agrandi s’ouvre de dos
  const START = { hautdos: BACK, basdos: BACK, fesse: BACK, ischio: BACK, mollet: BACK };

  class Corps3D extends HTMLElement {
    connectedCallback() {
      if (this.ready) return;
      this.map = this.closest('.bz-map, .cp-3d');
      if (!this.map) return;
      this.zone = this.dataset.zoom || '';
      this.key = ZONE_INDEX.get(this.zone)?.key || this.zone;
      if (this.zone && !window.SuiviCorps?.SPOTS_3D[this.key]) return;
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
      if (!gl) return; // les dessins à plat restent affichés
      this.ready = true;
      this.gl = gl;
      this.canvas = canvas;
      this.yaw = 0; this.pitch = 0; this.frame = 'tout'; this.foc = 0; this.leg = 0;
      try { this.start(); } catch { this.flat(); return; }
      const read = this.map.classList.contains('is-read');
      const bar = this.zone ? (VIEWS[this.key] || [FRONT, BACK, OUT, IN]).map(([name, yaw, pitch]) => `<button type="button" data-c3-view="${yaw * (this.zone.endsWith('_d') ? -1 : 1)},${pitch}">${name}</button>`).join('') : [['tout', 'Tout'], ['haut', 'Haut'], ['bas', 'Jambes']].map(([id, name]) => `<button type="button" data-c3-frame="${id}" aria-pressed="${id === 'tout'}">${name}</button>`).join('');
      const sides = this.zone ? '' : `<div class="c3-bar is-sides" role="group" aria-label="Côté affiché">${[FRONT, BACK].map(([name, yaw]) => `<button type="button" data-c3-view="${yaw},0">${name}</button>`).join('')}</div>`;
      this.innerHTML = `${sides}<div class="c3-stage"><span class="c3-side is-left"></span><span class="c3-side is-right"></span><button type="button" class="c3-turn" data-c3-turn="-1" aria-label="Tourner vers la gauche">‹</button><button type="button" class="c3-turn is-right" data-c3-turn="1" aria-label="Tourner vers la droite">›</button></div><p class="c3-help">Fais glisser pour tourner${read ? '' : ', touche pour choisir'}.</p><div class="c3-bar" role="group" aria-label="${this.zone ? 'Côté affiché' : 'Partie affichée'}">${bar}<button type="button" data-c3-flat>À plat</button></div>`;
      this.stage = this.querySelector('.c3-stage');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `${this.zone ? 'Schéma agrandi' : 'Corps'} en 3D. Bouton « À plat » pour choisir au clavier.`);
      this.stage.prepend(canvas);
      this.map.classList.add('is-3d');
      this.onclick = (event) => this.press(event);
      canvas.addEventListener('pointerdown', (event) => this.down(event));
      canvas.addEventListener('pointermove', (event) => this.move(event));
      canvas.addEventListener('pointerup', (event) => this.up(event));
      canvas.addEventListener('pointercancel', () => { this.hold = null; });
      canvas.addEventListener('webglcontextlost', () => { if (this.isConnected) this.flat(); });
      this.watch = new MutationObserver(() => this.draw());
      this.watch.observe(this.map, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
      this.resize = new ResizeObserver(() => this.draw());
      this.resize.observe(canvas);
      if (this.zone) this.aimAt(); else {
        const chosen = Object.keys(this.marked())[0]; // ouvert du côté de la zone déjà choisie
        this.yaw = chosen && /^(hautdos|basdos|fesse|ischio|mollet|talon)/.test(chosen) ? Math.PI : 0;
        behind = false;
      }
      // Petit mouvement à l’ouverture : on voit que ça tourne.
      const goal = this.yaw; this.yaw -= 0.6; this.glide(goal, this.pitch, 700);
    }
    disconnectedCallback() {
      // Le navigateur limite le nombre d’affichages 3D : celui-ci est rendu dès que la page change.
      if (!this.ready) return;
      this.watch?.disconnect(); this.resize?.disconnect(); cancelAnimationFrame(this.motion);
      this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
      this.gl = null; this.ready = false;
      this.map?.classList.remove('is-3d');
    }
    start() {
      const { gl } = this;
      if (gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < PIECES.length * 2 + ZONES.length + 4) throw new Error('appareil trop ancien');
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)); gl.attachShader(program, shader); }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('programme');
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, build().gpu, gl.STATIC_DRAW);
      [['p', 4, gl.SHORT, false, 0], ['n', 4, gl.BYTE, true, 8], ['q', 4, gl.UNSIGNED_BYTE, false, 12], ['o', 1, gl.UNSIGNED_BYTE, true, 16]].forEach(([name, size, type, unit, from]) => { const place = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(place); gl.vertexAttribPointer(place, size, type, unit, 20, from); });
      this.uniforms = Object.fromEntries(['turn', 'aim', 'view', 'A', 'B', 'tint', 'pick', 'hotA', 'hotB', 'clip', 'top', 'arms', 'side', 'foc', 'px', 'whole', 'grey'].map((name) => [name, gl.getUniformLocation(program, name)]));
      gl.uniform4fv(this.uniforms.A, new Float32Array(PIECES.flatMap((piece, i) => [...piece[4], i + piece[6] / 20])));
      gl.uniform4fv(this.uniforms.B, new Float32Array(PIECES.flatMap((piece) => [...piece[5], piece[0] * 10 + piece[1]])));
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
    }
    // Schéma agrandi : cadré un peu large autour de la zone, pour qu’on voie où on est.
    aimAt() {
      const { points, owner } = build(), id = ZONE_ID.get(this.zone) ?? ZONE_ID.get(`${this.zone}_g`), { key } = this;
      const [low, high] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
      owner.forEach((zone, t) => { if (zone === id) for (let i = 0; i < 9; i += 1) { const value = points[t * 9 + i], axis = i % 3; low[axis] = Math.min(low[axis], value); high[axis] = Math.max(high[axis], value); } });
      const right = this.zone.endsWith('_d');
      this.foc = this.zone.endsWith('_g') ? 1 : right ? -1 : 0;
      this.leg = LEG.test(key) ? this.foc : 0;
      this.aim = low.map((value, axis) => (value + high[axis]) / 2);
      this.half = Math.max(...low.map((value, axis) => high[axis] - value)) / 2 * 1.55 + 4;
      const [, yaw, pitch] = START[key] || (VIEWS[key] || [FRONT])[0];
      // Pied, cheville et talon : un peu de biais, plus lisible qu’un profil strict.
      this.yaw = (behind && TWO_SIDED.test(key) ? Math.PI : key === 'pied' ? -0.7 : /^(cheville|talon)$/.test(key) ? -1.35 : yaw) * (right ? -1 : 1);
      this.pitch = key === 'pied' ? 0.35 : pitch;
    }
    // Zones colorées du corps entier : 1 choisie ; 2 à 4 : signalée une, deux, trois fois ou plus (lecture seule).
    marked() {
      const entries = this.dataset.counts ? this.dataset.counts.split(',').map((item) => item.split(':')).map(([id, count]) => [id, 1 + Math.min(3, Number(count))]) : [...this.map.querySelectorAll('[data-zone][aria-pressed="true"]')].map((shape) => [shape.dataset.zone, 1]);
      const all = {};
      // Anciennes réponses sans côté (« poitrine ») : les deux moitiés.
      entries.forEach(([id, level]) => (ZONE_ID.has(id) ? [id] : [`${id}_g`, `${id}_d`]).forEach((zone) => { all[zone] = Math.max(all[zone] || 0, level); }));
      return all;
    }
    chosen() { const mark = this.map.querySelector('[data-spot-id][aria-pressed="true"]'); return mark ? targets(this.key).find((spot) => spot.id === Number(mark.dataset.spotId)) : null; }
    scale() {
      const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
      if (this.zone) return { w, h, aim: this.aim, half: this.half * Math.max(1, h / w * 0.85) };
      const [y, half] = FRAMES[this.frame];
      return { w, h, aim: [0, y, 0], half: this.frame === 'tout' ? Math.max(half, 57 * h / w) : half };
    }
    // De côté, l’autre jambe et les bras disparaissent s’ils cachent la zone ; vu du dessous, le pied reste seul.
    cut() { const across = Math.abs(Math.sin(this.yaw)) > 0.45 || Math.abs(this.pitch) > 0.5; return { clip: across ? this.leg : 0, arms: across && /^(aine|fesse|ventre|basdos)/.test(this.key), top: this.pitch < -0.5 && /^(pied|talon)$/.test(this.key) ? 16 : 999 }; }
    draw() {
      const { gl, canvas, uniforms: u } = this;
      if (!gl || !canvas.clientWidth) return;
      const { aim, half, w, h } = this.scale();
      const dense = Math.min(2, window.devicePixelRatio || 1);
      const [pw, ph] = [Math.round(w * dense), Math.round(h * dense)];
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
      gl.viewport(0, 0, pw, ph);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const [cos, sin] = [Math.cos(this.yaw), Math.sin(this.yaw)];
      const tint = new Float32Array(ZONES.length);
      const [pick, hotA, hotB] = [new Float32Array([-9, -9, -9]), new Float32Array(16), new Float32Array(16)];
      let side = 0;
      if (this.zone) {
        const spot = this.chosen();
        if (spot) {
          spot.ids.forEach((id, i) => { pick[i] = id; });
          spot.hot.forEach(({ a, b, r }, i) => { hotA.set([...a, r], i * 4); hotB.set([...b, 0], i * 4); });
          side = spot.side || (spot.ids.length && spot.ids.every((id) => PIECES[id][4][0] < 0.5 && PIECES[id][5][0] < 0.5) ? 0 : this.foc);
        }
      } else Object.entries(this.marked()).forEach(([id, level]) => { if (ZONE_ID.has(id)) tint[ZONE_ID.get(id)] = level; });
      const { clip, arms, top } = this.cut();
      gl.uniform1fv(u.tint, tint); gl.uniform3fv(u.pick, pick); gl.uniform4fv(u.hotA, hotA); gl.uniform4fv(u.hotB, hotB);
      gl.uniform4f(u.turn, cos, sin, Math.cos(this.pitch), Math.sin(this.pitch));
      gl.uniform3fv(u.aim, aim); gl.uniform2f(u.view, h / w / half, 1 / half);
      Object.entries({ clip, top, arms: arms ? 1 : 0, side, foc: this.foc, px: 2 * half / h, whole: this.zone ? 0 : 1, grey: this.dataset.counts === undefined ? 0 : 1 }).forEach(([name, value]) => gl.uniform1f(u[name], value));
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      if (!this.zone) this.querySelectorAll('[data-c3-view]').forEach((button, i) => { const on = String((i ? -cos : cos) > 0.7); if (button.getAttribute('aria-pressed') !== on) button.setAttribute('aria-pressed', on); });
      // Repères de part et d’autre.
      const sideways = Math.abs(cos) <= 0.6, limb = this.zone && /_/.test(this.zone) && !/^(poitrine|ventre|hautdos|basdos)$/.test(this.key);
      const names = limb ? (this.foc > 0 ? ['Intérieur', 'Extérieur'] : ['Extérieur', 'Intérieur']) : ['Droite', 'Gauche'];
      const [left, right] = Math.abs(this.pitch) > 0.5 && this.key !== 'pied' ? ['', ''] : !sideways ? (cos > 0 ? names : [names[1], names[0]]) : sin > 0 ? ['Dos', 'Face'] : ['Face', 'Dos'];
      const [a, b] = this.querySelectorAll('.c3-side');
      if (a.textContent !== left) a.textContent = left;
      if (b.textContent !== right) b.textContent = right;
    }
    // Point de la peau sous le doigt (le plus proche de l’œil) : zone, position, direction.
    hit(cx, cy) {
      const box = this.canvas.getBoundingClientRect(), { aim, half, h } = this.scale(), unit = 2 * half / h;
      const x = (cx - box.left - box.width / 2) * unit, y = -(cy - box.top - box.height / 2) * unit;
      const [cos, sin, cp, sp] = [Math.cos(this.yaw), Math.sin(this.yaw), Math.cos(this.pitch), Math.sin(this.pitch)];
      const { points: d, owner } = mesh, { clip, arms, top } = this.cut();
      const [X, Y, Z] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      let [best, found] = [-1e9, null];
      for (let t = 0, o = 0; t < owner.length; t += 1, o += 9) {
        const wide = Math.abs(d[o]), high = d[o + 1];
        if (high > top) continue;
        if (clip || arms) { const arm = high > 84 && wide > (high > 123.6 ? 13.2 + (138.5 - high) * 0.33 : 18.1 + (123.6 - high) * 0.35); if (arm || (clip && d[o] * clip < 0.05 && d[o + 3] * clip < 0.05)) continue; }
        for (let i = 0; i < 3; i += 1) { const px = d[o + i * 3] - aim[0], py = d[o + i * 3 + 1] - aim[1], pz = d[o + i * 3 + 2] - aim[2], z = pz * cos - px * sin; X[i] = px * cos + pz * sin; Y[i] = py * cp - z * sp; Z[i] = py * sp + z * cp; }
        if (Math.max(Y[0], Y[1], Y[2]) < y || Math.min(Y[0], Y[1], Y[2]) > y) continue;
        const area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]);
        if (Math.abs(area) < 1e-9) continue;
        const v = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) / area, w = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) / area;
        if (v < 0 || w < 0 || v + w > 1) continue;
        const depth = Z[0] * (1 - v - w) + Z[1] * v + Z[2] * w;
        if (depth > best) { best = depth; found = { t, v, w }; }
      }
      if (!found) return null;
      const { t, v, w } = found, at = [0, 1, 2].map((i) => [...d.subarray(t * 9 + i * 3, t * 9 + i * 3 + 3)]), a = add(at[1], at[0], -1), b = add(at[2], at[0], -1);
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], size = Math.hypot(...n) || 1;
      return { zone: ZONES[owner[t]], point: add(add(at[0], a, v), b, w), normal: n.map((value) => value / size) };
    }
    // Un peu à côté du corps : cherche autour du doigt.
    near(cx, cy) {
      for (const radius of [0, 7, 14]) for (let i = 0; i < (radius ? 8 : 1); i += 1) { const found = this.hit(cx + radius * Math.cos(i * Math.PI / 4), cy + radius * Math.sin(i * Math.PI / 4)); if (found) return found; }
      return null;
    }
    // Un appui pendant la rotation ne l’arrête pas ; un doigt qui bouge un peu reste un appui.
    down(event) { this.hold = { x: event.clientX, y: event.clientY, yaw: this.yaw, moved: false }; try { this.canvas.setPointerCapture(event.pointerId); } catch { /* pointeur déjà levé */ } }
    move(event) {
      if (!this.hold) return;
      const dx = event.clientX - this.hold.x;
      if (!this.hold.moved) {
        if (Math.abs(dx) <= 12 && Math.abs(event.clientY - this.hold.y) <= 14) return;
        cancelAnimationFrame(this.motion);
        Object.assign(this.hold, { moved: true, x: event.clientX, yaw: this.yaw });
        return;
      }
      this.goal = this.yaw = this.hold.yaw + dx * 0.012;
      if (!this.waiting) this.waiting = requestAnimationFrame(() => { this.waiting = 0; this.draw(); });
    }
    up(event) {
      const { hold } = this;
      this.hold = null;
      if (!hold || hold.moved || this.map.classList.contains('is-read')) return;
      const found = this.near(event.clientX, event.clientY);
      if (!found) return;
      if (!this.zone) { behind = Math.cos(this.yaw) < 0; this.tap(`[data-zone="${found.zone}"]`); return; }
      if (this.foc && found.point[0] * this.foc < -1) return; // l’autre côté du corps
      const spot = spotAt(this.key, found.point, found.normal);
      if (spot) this.tap(`[data-spot-id="${spot.id}"]`);
    }
    tap(selector) { this.map.querySelector(selector)?.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    glide(yaw, pitch = this.pitch, time = 350) {
      cancelAnimationFrame(this.motion);
      this.goal = yaw;
      if (still()) { this.yaw = yaw; this.pitch = pitch; this.draw(); return; }
      const [y0, p0, begin] = [this.yaw, this.pitch, performance.now()];
      const frame = (now) => { const t = Math.min(1, Math.max(0, (now - begin) / time)), k = 1 - (1 - t) ** 3; this.yaw = y0 + (yaw - y0) * k; this.pitch = p0 + (pitch - p0) * k; this.draw(); if (t < 1) this.motion = requestAnimationFrame(frame); };
      this.draw();
      this.motion = requestAnimationFrame(frame);
    }
    press(event) {
      const button = event.target.closest('button');
      if (!button) return;
      const { c3Turn, c3Frame, c3View } = button.dataset;
      const unit = this.zone ? Math.PI / 4 : Math.PI / 2;
      // Compte depuis l’arrivée prévue : deux appuis rapides font bien deux quarts de tour.
      if (c3Turn) this.glide((Math.round((this.goal ?? this.yaw) / unit) + Number(c3Turn)) * unit);
      if (c3View) { const [yaw, pitch] = c3View.split(',').map(Number), turn = 2 * Math.PI; this.glide(yaw + Math.round((this.yaw - yaw) / turn) * turn, pitch); }
      if (c3Frame) { this.frame = c3Frame; this.querySelectorAll('[data-c3-frame]').forEach((item) => item.setAttribute('aria-pressed', String(item === button))); this.draw(); }
      if ('c3Flat' in button.dataset) { const flat = this.map.classList.toggle('is-flat'); button.textContent = flat ? 'En 3D' : 'À plat'; this.draw(); }
    }
    flat() { this.map.classList.remove('is-3d', 'is-flat'); this.watch?.disconnect(); this.resize?.disconnect(); this.gl = null; this.replaceChildren(); }
  }

  document.head.insertAdjacentHTML('beforeend', `<style>
    corps-3d{display:none;grid-column:1/-1}.is-3d>corps-3d{display:block}.bz-map.is-3d:not(.is-flat)>figure,.cp-3d.is-3d:not(.is-flat)>.cp-views{display:none}.is-flat :is(.c3-stage,.c3-help,[data-c3-frame],[data-c3-view]){display:none}
    .c3-stage{position:relative;height:min(470px,62vh);border-radius:21px;background:radial-gradient(ellipse at 50% 35%,rgba(255,255,255,.9),rgba(200,188,180,.28));overflow:hidden}.cp-3d .c3-stage{height:min(420px,56vh);margin-top:8px}.c3-stage canvas{display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}.c3-stage canvas:active{cursor:grabbing}.is-read .c3-stage{height:380px}
    .c3-side{position:absolute;top:8px;left:8px;padding:3px 8px;border-radius:12px;background:rgba(255,255,255,.82);color:#4c4548;font-size:14px;font-weight:600;pointer-events:none}.c3-side:empty{display:none}.c3-side.is-right{left:auto;right:8px}
    .c3-stage .c3-turn{position:absolute;top:50%;left:5px;display:grid;place-items:center;width:44px;height:44px;min-height:0;margin:-22px 0 0;padding:0 0 3px;border:1px solid var(--t-line);border-radius:50%;background:#fff;color:var(--t-ink);font:600 28px/1 var(--f),system-ui,sans-serif;cursor:pointer}.c3-stage .c3-turn.is-right{left:auto;right:5px}
    .c3-help{margin:8px 0 0!important;text-align:center;color:var(--t-ink2);font-size:14px}corps-3d .c3-bar{display:flex;flex-wrap:wrap;justify-content:center;gap:5px;margin-top:8px}corps-3d .is-sides{margin:0 0 8px}corps-3d .c3-bar.is-sides button{flex:1 1 0}.is-flat .is-sides{display:none}corps-3d .c3-bar button{flex:0 1 auto;width:auto;min-height:44px;margin:0;padding:5px 13px;border:1px solid var(--t-line);border-radius:12px;background:#fff;color:var(--t-ink);font:600 14px var(--f),system-ui,sans-serif;cursor:pointer}corps-3d .c3-bar button[aria-pressed="true"]{border-color:var(--t-acc);background:var(--t-acc);color:#fff}
    .cp-3d.is-3d:not(.is-flat)+.cp-key .cp-m{background:#c0453b}.cp-3d.is-3d:not(.is-flat)+.cp-key .cp-t{background:#ecebe4}.cp-3d.is-3d:not(.is-flat)+.cp-key .cp-o{background:#e6cf9f}
    html.theme-dark .cp-3d.is-3d:not(.is-flat)+.cp-key .cp-t{background:#ecebe4}
    html.theme-dark .c3-stage{background:radial-gradient(ellipse at 50% 35%,rgba(255,255,255,.16),rgba(255,255,255,.03))}
    @media print{.is-3d>corps-3d{display:none!important}.bz-map.is-3d>figure{display:block!important}.cp-3d.is-3d>.cp-views{display:grid!important}}
  </style>`);
  window.SuiviCorps3D = { build, ZONES, targets, spotAt };
  customElements.define('corps-3d', Corps3D);
})();
