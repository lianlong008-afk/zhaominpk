(() => {
  'use strict';
  const B = globalThis.Brawl ||= {};
  const {PI, sin, cos, abs, min, max} = Math, TAU = PI*2;
  const white = '#fffef7', ink = '#060d28';
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const colors = {
    tim:['#1680ff','#57efff'], bao:['#ff2454','#ffad23'],
    lin:['#ff8615','#ffea53'], he:['#008dcc','#54ffdb'],
    tomato:['#f80e44','#ff8043'], luo:['#852dee','#ffcb5b'],
    tiger:['#ff6212','#ffe03b'], bunny:['#ad38ff','#ff7dd9'],
    zhao:['#1275ee','#73faff']
  };
  const unit = n => max(0,min(1,n));
  const smooth = n => unit(n)**2*(3-2*unit(n));
  const ease = n => 1-(1-unit(n))**3;
  const fract = n => n-Math.floor(n);
  // Time and slot are the only particle inputs. A replay paused on a hit
  // preserves spark locations, the shutter phase and the hammer's trajectory.
  const seed = i => fract(sin(13.51*i+5.25)*6089.347);
  const envelope = (t, start, peak, hold, end) =>
    smooth((t-start)/(peak-start)) * (1-smooth((t-hold)/(end-hold)));

  function gradient(c, x, y, x2, y2, ...stops) {
    const g = c.createLinearGradient(x,y,x2,y2);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
    return g;
  }
  function path(c, points) {
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for(let i=2; i<points.length; i+=2) c.lineTo(points[i],points[i+1]);
  }
  function stroke(c, color, width, points) {
    path(c,points);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function polygon(c, color, ...points) {
    path(c,points);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function oval(c, x, y, w, h, color, width=0, start=0, end=TAU) {
    if (w<=0 || h<=0) return;
    c.beginPath();
    c.ellipse(x,y,w,h,0,start,end);
    if (width) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function glow(c, x, y, rx, ry, color, power=1) {
    if (rx<=0 || ry<=0 || power<=0) return;
    c.save();
    c.globalAlpha *= unit(power);
    c.translate(x,y);
    c.scale(rx,ry);
    const g = c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);
    g.addColorStop(.28,color+'a0');
    g.addColorStop(.65,color+'34');
    g.addColorStop(1,color+'00');
    c.fillStyle = g;
    c.fillRect(-1,-1,2,2);
    c.restore();
  }
  function flare(c,x,y,r,color) {
    if (r<1) return;
    glow(c,x,y,r,r,color,.93);
    const a=r*.105;
    polygon(c,white,x-r,y,x-a,y-a,x,y-r*.81,x+a,y-a,x+r,y,x+a,y+a,x,y+r*.81,x-a,y+a);
  }
  function light(c,color,width,...pts) {
    stroke(c,color+'45',width*3.1,pts);
    stroke(c,color,width,pts);
    stroke(c,white,max(.8,width*.32),pts);
  }
  function embers(c, x, y, age, color, count, reach=150) {
    const s=unit(age/.36);
    if (s<=0 || s>=1) return;
    c.save();
    c.globalAlpha *= 1-s*s;
    for(let i=0;i<count;i++) {
      const a = PI*(.06+.88*seed(i+9)), speed = reach*(.28+.9*seed(i*3+1));
      const vx = cos(a)*speed*1.35, vy = -sin(a)*speed;
      const px = x+vx*s, py = y+vy*s+82*s*s;
      const d = .13*(1-s);
      stroke(c,i%3 ? color : white,1.4+2.3*seed(i+7),[px-vx*d,py-(vy+164*s)*d,px,py]);
    }
    c.restore();
  }

  // Focus brackets and a rotating seven-blade iris frame the photographer's beam.
  function lens(c, x, y, r, angle) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    oval(c,0,0,r,r,'#061852');
    oval(c,0,0,r,r,'#63efff',3);
    for (let i=0;i<7;i++) {
      c.rotate(TAU/7);
      polygon(c,gradient(c,0,-r,0,r*.4,'#85fbff','#146ade','#020e42'),
        0,-r*.93,r*.68,-r*.61,r*.31,r*.13,r*.10,-r*.33);
    }
    oval(c,0,0,r*.39,r*.39,'#8cffff',2);
    oval(c,0,0,r*.22,r*.22,white);
    c.restore();
  }
  function brackets(c,x,y,w,h,color) {
    for (const a of [-1,1]) for (const b of [-1,1]) {
      const u=x+a*w,v=y+b*h;
      light(c,color,3,u-19*a,v,u,v,u,v-18*b);
    }
  }
  function shutter(c,{m,t,p,front,hot}) {
    // The camera sits at chest level. Keep the beam at the same height as
    // the ordinary shutter flash, even when rendered on the raised stage.
    c.translate(0,-54);
    const end=m.forward, beam=ease(t/m.times[0]), r=45+p*17;
    if (front) {
      flare(c,64,-8,16+43*p,hot);
      glow(c,end*.55,12,end*.58,22,hot,.19*p);
      return;
    }
    const radius=m.up*(.44+.56*p);
    const band=gradient(c,0,-radius,0,radius,'#004bff00','#088bfcad','#abffff','#0f6affad','#173bff00');
    glow(c,end*.48,0,end*.69,135,hot,.6*beam);
    c.fillStyle=band;
    c.fillRect(-m.back,-radius,(end+m.back)*beam,2*radius);
    light(c,hot,6+13*p,18,-4,end*beam,0);
    for(let i=0;i<11;i++) {
      const x=fract(t*1.93+i/11)*end*beam;
      const y=(i%2?1:-1)*(8+seed(i)*42);
      stroke(c,i%3 ? '#c5faff' : hot,1.2+(i%3),[max(0,x-99),y,x,y*.93]);
    }
    for(let i=0;i<4;i++) {
      const s=fract(t*1.61+i*.25);
      const x=(86+s*(end-86))*beam;
      oval(c,x,0,12+s*14,26+s*radius,hot,2.5,-1.26+t*7,3.6+t*7);
      oval(c,x,0,17+s*14,32+s*radius,'#ffffff70',1.4);
    }
    glow(c,47,-3,145,130,'#2e94ff');
    lens(c,47,-3,r,t*5);
    brackets(c,end-39,0,43,63,hot);
    flare(c,end*beam,0,25+44*p,hot);
  }

  function fissure(c,{m,t,p,front,hot}) {
    const y=47, w=m.forward;
    if (front) {
      const crack=[-m.back,y];
      for(let i=1;i<30;i++) crack.push(-m.back+(w+m.back)*i/30,y+(seed(i)-.5)*20);
      crack.push(w,y);
      stroke(c,'#30091b',14,crack);
      light(c,hot,3.5+5*p,...crack);
      for(const n of m.times) {
        embers(c,-w*.56,y,t-n,hot,10,133);
        embers(c,w*.56,y,t-n,hot,10,133);
      }
      return;
    }
    glow(c,0,y,w*1.25,235,'#ff192c',.7);
    glow(c,0,y,w*1.04,66,hot,.7);
    // Paired curling flame petals open outward from the fracture.
    for (const dir of [-1,1]) for(let i=0;i<6;i++) {
      const x=dir*(19+i*69), h=(103+42*cos(i*1.4+t*14))*(.64+.8*p);
      const tip=x+dir*(i===0 ? 24 : 59);
      c.beginPath();
      c.moveTo(x-64*dir,y);
      c.bezierCurveTo(x-93*dir,y-h*.46,tip-24*dir,y-h*.59,tip,y-h);
      c.bezierCurveTo(tip+5*dir,y-h*.42,x+74*dir,y-10,x+28*dir,y);
      c.fillStyle=gradient(c,0,y-h,0,y,'#ff0079','#ff2709','#ff9911',white);
      c.fill();
      polygon(c,'#ffed7d',x-30*dir,y,x+dir*24,y-h*.54,x+17*dir,y-17,x+49*dir,y);
    }
    for(let i=0;i<24;i++) {
      const s=fract(t*1.6+seed(i)), x=(seed(i+8)-.5)*w*2;
      const yy=y-(66+92*seed(i+17))*4*s*(1-s), r=4+11*seed(i+4);
      polygon(c,'#461328',x-r,yy,x,yy-r,x+r,yy-3,x+2,yy+r);
      polygon(c,'#ff714d',x,yy-r,x+r,yy-3,x-2,yy);
    }
  }

  function goldCoin(c,x,y,r,t) {
    c.save();
    c.translate(x,y);
    c.rotate(.31*sin(t));
    c.scale(.24+.76*abs(cos(t)),1);
    oval(c,0,2,r+2,r+2,'#ab5100');
    oval(c,0,0,r,r,gradient(c,0,-r,0,r,white,'#ffe522','#ee8411'));
    oval(c,0,0,r*.73,r*.73,'#c5680a',1.7);
    stroke(c,'#a55711',2.3,[-r*.33,-r*.4,0,0,r*.33,-r*.4]);
    stroke(c,'#a55711',2.3,[0,0,0,r*.44]);
    stroke(c,'#a55711',2.3,[-r*.27,r*.12,r*.27,r*.12]);
    c.restore();
  }
  function bull(c,{m,t,p,front,hot}) {
    const w=m.forward, h=m.up, y=48;
    if (front) {
      for(let i=0;i<12;i++) {
        const s=fract(t*1.28+seed(i));
        const x=27+seed(i+7)*(w-38), yy=y-s*(h+y);
        goldCoin(c,x,yy,7+8*seed(3*i),t*8+i);
      }
      return;
    }
    glow(c,w/2,-h*.38,w*.89,h*.74,'#ffb000',.66);
    const rise=ease(t/m.times[0]);
    for(let i=0;i<7;i++) {
      const x=21+i*(w-32)/7, top=y-(y+h)*(.35+.57*i/6)*rise;
      const sw=19+9*p;
      c.fillStyle=gradient(c,x-sw/2,0,x+sw/2,0,'#ff630097','#ffcf1c','#fff8ba','#ffae05');
      c.fillRect(x-sw/2,top,sw,y-top);
      light(c,hot,3,x,top-33,x,y);
      oval(c,x,top,sw*.5,4,white);
      flare(c,x,top-33,10+9*p,hot);
    }
    const trace=[-m.back,y,48,-74,83,-55,127,-205,160,-175,211,-330,w-5,-h+4];
    c.save();
    c.scale(1,rise);
    stroke(c,'#d04b00',17,trace);
    light(c,hot,10,...trace);
    polygon(c,white,w,-h,w-5,-h+68,w-24,-h+42,w-52,-h+53);
    c.restore();
    glow(c,w*.51,y,w*.68,48,hot,.92);
    flare(c,w-4,-h*rise,24+20*p,hot);
  }

  function magnetic(c,{m,t,p,front,hot}) {
    const r=m.radii[0], finish=ease((t-m.times[2])/.17);
    if (!front) {
      const core=39+29*p+finish*90;
      const g = c.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0,'#03102d');
      g.addColorStop(.51,'#0b2c61bd');
      g.addColorStop(.86,'#126daf64');
      g.addColorStop(1,'#42ffdba6');
      oval(c,0,0,r,r,g);
      oval(c,0,0,r,r,hot,3);
      for(let j=0;j<48;j++) {
        const a=j*TAU/48+t*1.4, inner=r-(j%4?7:24);
        stroke(c,j%4 ? hot : white,j%4?2:4,[inner*cos(a),inner*sin(a),r*cos(a),r*sin(a)]);
      }
      for(let j=0;j<16;j++) {
        const s=fract(t*1.95+j*.19);
        const d=44+(r-44)*(1-s)**1.3;
        const a=j*2.4+t*1.72+s*1.91;
        const points=[];
        for(let b=0;b<7;b++) {
          const v=a-b*.035, z=min(r-3,d+8*b);
          points.push(z*cos(v),z*sin(v));
        }
        stroke(c,j%2?'#72f4ffbe':'#25fccca6',2.5,points);
        oval(c,d*cos(a),d*sin(a),4,4,white);
      }
      glow(c,0,0,core*3,core*3,hot,.84);
      oval(c,0,0,core,core,'#081838');
      oval(c,0,0,core+3,core+3,white,4);
      if (finish>0) oval(c,0,0,finish*r,finish*r,white,6);
    }
    // The near segment and far segment are drawn in different passes.
    for(let i=0;i<3;i++) {
      c.save();
      c.rotate(t*1.68+i*PI/3);
      const a=front?0:PI, b=front?PI:TAU;
      oval(c,0,0,r*.932,r*.325,hot+'66',9,a,b);
      oval(c,0,0,r*.932,r*.325,white,2,a,b);
      const phase=(t*7.43+i*2.15)%TAU;
      if(phase>=a && phase<b) flare(c,r*.932*cos(phase),r*.325*sin(phase),28,hot);
      c.restore();
    }
  }

  function fruit(c,x,y,r,angle) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    const g=c.createRadialGradient(-r*.3,-r*.42,0,0,0,r);
    g.addColorStop(0,'#ffb06c');
    g.addColorStop(.42,'#ff4a1e');
    g.addColorStop(.85,'#dc102d');
    g.addColorStop(1,'#821439');
    oval(c,0,0,r,r*.9,g);
    oval(c,0,0,r,r*.9,'#ffba64',2);
    oval(c,-r*.45,-r*.3,r*.2,r*.1,'#ffefcc');
    c.scale(r/25,r/25);
    polygon(c,'#239b3d',-19,-13,-8,-21,-10,-31,1,-23,9,-31,9,-22,19,-12,4,-15,-2,-9,-6,-15);
    stroke(c,'#cefa54',2.7,[-13,-16,-4,-20,3,-17,8,-25]);
    c.restore();
  }
  function barrage(c,{m,t,front,hot}) {
    for(let j=0;j<3;j++) {
      const age=t-m.times[j], size=(m.forward+m.back)/6;
      if(age<-.31 || age>.29) continue;
      for(let i=0;i<6;i++) {
        const x=-m.back+size*(i+.32+.33*seed(i*4+j));
        const y=26+17*sin(3*i+j), r=18+10*seed(7*i+j);
        if (age<0) {
          const s=unit(1+age/.31);
          const py=-m.up+(m.up+y)*s*s, px=x+44*(s-1);
          if (front) {
            oval(c,x,y,31,9,'#ff613baa',3);
            oval(c,x,y,30*(1-s),8*(1-s),white,2);
          } else {
            const fire=gradient(c,px,py-150,px,py,'#ff224300','#ff2d3bb8',hot,white);
            polygon(c,fire,px-26,py-150,px+r,py,px-r,py);
            glow(c,px,py,59,67,'#ff5427',.91);
            fruit(c,px,py,r,-.21+.6*sin(s*5+i));
          }
        } else if(!front) {
          const s=ease(age/.29), height=83+74*seed(i+j);
          c.save();
          c.globalAlpha *= 1-smooth(age/.29);
          glow(c,x,y-30,100,116,'#ff4815');
          for(let k=0;k<5;k++) {
            const a=PI*(k+.5)/5;
            oval(c,x+62*s*cos(a),y-height*s*sin(a),32-16*s,32-14*s,k%2?'#ff2451':'#ff701f');
          }
          flare(c,x,y-10,90*(1-s)+40,hot);
          c.restore();
        } else {
          embers(c,x,y,age,hot,5,142);
        }
      }
    }
  }

  function gavel(c,{m,t,p,front,hot}) {
    const cx=m.forward*.57;
    const fall=max(...m.times.map((n,i) =>
      envelope(t,n-(i===2 ? .13 : .18),n,n+.042,n+(i===2 ? .29 : .155))));
    if (front) {
      for(const n of m.times) if(t>=n && t-n<.36) {
        const s=unit((t-n)/.25);
        if(s<1) oval(c,cx,42,m.forward*.5*s,34*s,'#ffdb71',1+7*(1-s));
        embers(c,cx,33,t-n,hot,19,221);
      }
      return;
    }
    const h=137;
    glow(c,cx,-104,270,289,'#8e2bff',.87);
    oval(c,cx,-104,h,h,'#301670bd');
    oval(c,cx,-104,h,h,'#dfb7ff',3);
    oval(c,cx,-104,h-16,h-16,hot,1.6);
    for(let i=0;i<24;i++) {
      const a=i*PI/12+t*1.1;
      stroke(c,hot,i%3?1.5:4,[cx+(h-14)*cos(a),-104+(h-14)*sin(a),cx+(h-3)*cos(a),-104+(h-3)*sin(a)]);
    }
    const gild=gradient(c,0,-12,0,10,'#8d400f',hot,white,'#e59718','#4e1b08');
    oval(c,cx,47,123,23,'#451c78');
    oval(c,cx,39,123,23,hot,6);
    oval(c,cx,39,107,15,'#d59dff',3);
    c.save();
    c.translate(cx-45*(1-fall),-177+147*fall);
    c.rotate(-.58*(1-fall)+.038);
    const metal=gradient(c,0,-69,0,69,'#ffe89a','#ad601b','#ffda74','#fff3bd','#ffca54','#89431d','#ffe3a3');
    const ebony=gradient(c,-78,0,78,0,'#291035','#75368e','#bb7ad6','#5b2471','#210e30');
    stroke(c,ink,35,[-180,0,0,0]);
    stroke(c,gild,27,[-179,0,0,0]);
    c.fillStyle=ebony;
    c.fillRect(-76,-54,152,108);
    c.fillStyle=metal;
    for (const d of [-1,1]) {
      c.fillRect(-91,d*54-12,182,24);
      c.fillRect(-80,d*34-2,160,4);
      oval(c,0,d*65,91,8,'#ffe98e');
    }
    oval(c,0,0,29,29,'#301751');
    oval(c,0,0,29,29,hot,4);
    flare(c,0,0,25,hot);
    c.restore();
    glow(c,cx,42,213,125,hot,p);
    if(p>.4) flare(c,cx,42,82*p,hot);
  }

  function fist(c,x,y,r,opacity) {
    c.save();
    c.globalAlpha*=opacity;
    c.translate(x,y);
    c.scale(r,r);
    const cloth=gradient(c,0,-29,0,32,'#fff8bd','#ff8c0d','#f04412','#631020');
    polygon(c,cloth,-132,-13,-34,-26,-27,27,-133,16);
    c.fillStyle='#19234c';
    c.fillRect(-67,-28,37,56);
    c.fillStyle=white;
    c.fillRect(-59,-27,7,54);
    oval(c,-12,0,45,35,cloth);
    for(let i=0;i<4;i++) {
      const v=i*15-24;
      const u=-i*i*1.34;
      oval(c,u,v,25,11,'#8f240c');
      oval(c,u,v-1,25,10,gradient(c,0,v-10,0,v+9,'#fff5c5','#ffb414','#b3300b'));
    }
    oval(c,-17,22,27,12,cloth);
    c.restore();
  }
  function rush(c,{m,t,p,front,hot}) {
    const w=m.forward;
    if(!front) {
      brackets(c,w*.5,-5,w*.5,m.up-11,hot);
      const x=w-36;
      c.fillStyle=ink;
      c.fillRect(x-25,-102,50,36);
      c.fillStyle='#495e82';
      c.fillRect(x-22,-99,44,30);
      oval(c,x-13,-91,5,5,'#ff2149');
      lens(c,x+7,-84,15,t*4);
      for(let i=0;i<19;i++) {
        const x=fract(t*3+seed(i))*w,y=(seed(i+23)-.5)*197;
        polygon(c,i%3?hot+'9e':white,x-76,y+1,x+8,y-2,x,y+2);
      }
    }
    for(let i=0;i<3;i++) {
      const age=t-m.times[i];
      if(age<-.13 || age>.23) continue;
      const y=[-56,29,-3][i], k=i===2?1.34:.96;
      const punch=ease((age+.13)/.13);
      const x=56+(w-78)*punch;
      if(front) {
        flare(c,x+19,y,52*p,hot);
        embers(c,x,y,age,hot,9,108);
      } else {
        c.save();
        c.globalAlpha*=1-smooth((age-.035)/.186);
        glow(c,x-34,y,150,71,'#ff761a');
        if(i===2) {
          for(const side of [-1,1]) {
            const yy=y+side*51;
            light(c,hot,3,x-206,yy+side*20,x-84,yy+side*7,x+33,y);
            fist(c,x-109,yy,k*.56,.65);
          }
        }
        for(let j=2;j>=0;j--) fist(c,x-j*68,y+sin(t*21+i)*j*17,k,j? .46/j:1);
        c.restore();
      }
    }
  }
  function note(c,x,y,a,color) {
    c.save();
    c.translate(x,y);
    c.rotate(a);
    glow(c,0,0,35,35,color);
    stroke(c,white,4,[-9,7,-9,-10,10,-15,10,5]);
    oval(c,-13,9,7,5,white);
    oval(c,5,6,7,5,white);
    c.restore();
  }
  function encore(c,{m,t,p,front,hot}) {
    if(!front) {
      const beams=gradient(c,0,-448,0,59,'#dc41ff00','#895fff80','#ff61d29f');
      for (const dir of [-1,1]) {
        for (let k=0;k<3;k++) {
          const x=dir*(k*130+62+55*sin(6*t+k));
          polygon(c,beams,dir*38,49,x-91,-448,x+91,-448);
        }
      }
      glow(c,0,0,408,307,'#9b37ff',.52);
      for(let i=0;i<23;i++) {
        const a=i*2.397+t, r=77+fract(t*.85+seed(i))*340;
        flare(c,cos(a)*r,sin(a)*r,5+9*abs(sin(6*t+i)),i%2?hot:'#5bdbff');
      }
    }
    for(let i=0;i<3;i++) {
      const age=t-m.times[i];
      if(age<-.19 || age>.34) continue;
      const r=m.radii[i]*(.12+.88*ease((age+.19)/.19));
      c.save();
      c.globalAlpha*=1-smooth(age/.34);
      if(!front) {
        const wave=gradient(c,-r,-r,r,r,'#42eaff','#eeaaff','#ff42ac','#6ed9ff');
        oval(c,0,0,r,r,'#fa8dff4a',20);
        oval(c,0,0,r,r,wave,9);
        oval(c,0,0,r-5,r-5,white,2.5);
        for(let j=0;j<76;j++) {
          const a=TAU*j/76+t*.75;
          const amp=5+(12+17*p)*(.5+.5*sin(23*t+j*3.7));
          stroke(c,j%3?hot:white,3.6,[r*cos(a),r*sin(a),(r+amp)*cos(a),(r+amp)*sin(a)]);
        }
      } else {
        for(let j=0;j<7;j++) {
          const a=TAU*j/7+t*1.5;
          note(c,r*cos(a),r*sin(a),.27*cos(a),j%2?hot:'#57e7ff');
        }
      }
      c.restore();
    }
  }

  // Tapered droplet with a refracted lower rim and a moving specular edge.
  // Its point trails the direction of travel.
  function tear(c,x,y,r,turn=0) {
    if(r<.45) return;
    c.save();
    c.translate(x,y);
    c.rotate(turn);
    c.scale(r,r);
    if (r<4) {
      oval(c,0,0,.72,1.46,'#adedff');
      oval(c,-.18,-.28,.39,.82,white);
    } else {
      c.beginPath();
      c.moveTo(0,-2);
      c.bezierCurveTo(-.16,-1.27,-1,-.52,-1,.09);
      c.bezierCurveTo(-1,1.42,1,1.42,1,.09);
      c.bezierCurveTo(1,-.52,.16,-1.27,0,-2);
      c.fillStyle=gradient(c,-.61,-1,.42,.96,'#d3ffff','#25d9ff','#0565e0','#1ce8ff','#efffff');
      c.fill();
      c.strokeStyle='#c6ffff';
      c.lineWidth=.09;
      c.stroke();
      oval(c,-.49,-.22,.17,.38,white);
      oval(c,-.41,.31,.116,.116,white);
      oval(c,0,.03,.79,.77,'#9fffff',.085,.19,1.96);
    }
    c.restore();
  }
  B.tearDrop=tear;

  // A breaking wave points along local +X. The foam curls into its own
  // hollow while the submerged edge dissolves into the deck reflection.
  function crest(c,x,y,w,h,dir,phase) {
    if (w<2 || h<2) return;
    c.save();
    c.translate(x,y);
    c.scale(dir*w/220,h/170);
    c.beginPath();
    c.moveTo(-167,7);
    c.bezierCurveTo(-96,-15,-118,-109,-48,-153);
    c.bezierCurveTo(18,-194,111,-155,88,-101);
    c.bezierCurveTo(61,-150,-3,-115,19,-65);
    c.bezierCurveTo(36,-25,101,-12,151,-2);
    c.quadraticCurveTo(-4,34,-167,7);
    c.fillStyle=gradient(c,-54,-174,-18,20,'#f6ffff','#57fbff','#058efa','#1145d8','#0756cd3f');
    c.fill();
    for(let i=0;i<6;i++) {
      const off=i*9+4*sin(phase*14+i);
      c.beginPath();
      c.moveTo(-139+off,5);
      c.bezierCurveTo(-76+off,-38,-110+off,-156,10,-155+off*.54);
      c.strokeStyle=i%2?'#96feff97':'#0065dba8';
      c.lineWidth=i%2?2.2:5;
      c.stroke();
    }
    // The scalloped white lip has hanging lobes and small detached beads.
    c.beginPath();
    c.moveTo(-122,-45);
    c.bezierCurveTo(-90,-154,-37,-181,21,-174);
    c.bezierCurveTo(72,-181,109,-139,93,-104);
    c.quadraticCurveTo(88,-89,79,-82);
    c.quadraticCurveTo(87,-129,54,-112);
    c.quadraticCurveTo(64,-120,64,-130);
    c.quadraticCurveTo(30,-151,4,-114);
    c.quadraticCurveTo(17,-142,40,-142);
    c.quadraticCurveTo(15,-162,-27,-132);
    c.quadraticCurveTo(-18,-148,-8,-151);
    c.quadraticCurveTo(-75,-136,-94,-74);
    c.quadraticCurveTo(-92,-91,-91,-94);
    c.lineTo(-122,-45);
    c.fillStyle=gradient(c,0,-176,0,-80,white,'#baffff','#29bfff');
    c.fill();
    for(let k=0;k<19;k++) {
      const z=fract(phase*1.72+seed(k+42)), a=-2.85+2.66*seed(k+5);
      const r=79+z*42, dx=16+r*cos(a), dy=-100+r*sin(a)+z*18;
      oval(c,dx,dy,1+seed(k)*5*(1-z),1+seed(k)*8*(1-z),k%3?white:'#73faff');
    }
    c.restore();
  }

  // Ballistic spray. Both passes use identical time and seed, splitting
  // long plumes behind the actors from short beads in front of their shoes.
  function spray(c,x,y,age,reach,count,front) {
    const s=age/.42;
    if(s<0 || s>=1) return;
    c.save();
    c.globalAlpha*=1-s**3;
    const h=front?.37:1;
    for(let i=0;i<count;i++) {
      const u=seed(i+4), d=seed(3*i+11), v=seed(i+96);
      const dx=(u-.5)*reach*2.15, dy=-reach*h*(.38+1.75*d);
      const bx=x+dx*s, by=y+dy*s+reach*h*s*s*1.54;
      if(by>y+27) continue;
      const a=Math.atan2(-dx,dy+3.08*reach*h*s);
      tear(c,bx,by,(2.1+v*7.3)*(1-.6*s),a);
      if(i%9===0 && s>.22) flare(c,bx-4,by,19*(1-s),'#74faff');
    }
    c.restore();
  }

  // Two streams descend from tear-shaped reservoirs. The leading edge
  // accelerates to the floor at the first hit, then contracts into the pull.
  function cascade(c,side,t,first,second) {
    const flow=envelope(t,0,.12,second-.045,second+.18);
    if(flow<.01) return;
    const fall=unit((t-.04)/(first-.04))**2;
    const root=159+24*sin(t*5)+side*12, top=-318-25*sin(7*t+side);
    const deep=(44-top)*fall;
    const w=(24+10*sin(t*7+1)+17*fall)*flow;
    const mid=u=>root+22*sin(u*4.3-t*6)*u-46*u*u;
    const edge=(u,i)=>mid(u)+w*i*(.42+u*.45+.72*u**7+.079*sin(u*12-t*41+i));
    c.save();
    c.scale(side,1);
    c.globalAlpha*=flow;
    glow(c,root,top,110,133,'#32cfff',.89);
    if(deep>1) {
      glow(c,root-19,top+deep/2,118,deep*.71,'#00bcff',.56);
      c.beginPath();
      for(const i of [1,-1]) for(let k=0;k<=24;k++) {
        const u=i===1 ? k/24 : 1-k/24;
        c.lineTo(edge(u,i),top+u*deep);
      }
      c.closePath();
      c.fillStyle=gradient(c,root-w,top,root+w,top,'#bdffff','#288afc','#166ade','#27ddff','#a6ffff');
      c.fill();
      c.strokeStyle='#d1ffff';
      c.lineWidth=2.4;
      c.stroke();
      for(let i=0;i<18;i++) {
        const v=fract(t*(2+seed(i))+seed(i+23)), offset=seed(i+11)*1.88-.94;
        const next=min(v+.055+seed(i)*.28,1);
        const pts=[];
        for(let k=0;k<=5;k++){
          const u=v+(next-v)*k/5;
          pts.push(edge(u,offset),top+u*deep);
        }
        stroke(c,i%3?'#89ffffbc':white,1.3+seed(i+65)*3.7,pts);
      }
      tear(c,mid(1),top+deep,22*(1-fall),.14);
    }
    tear(c,root,top-5,flow*(32+6*sin(t*12)),-.13);
    flare(c,root-15,top-11,18+9*cos(t*18),'#a2ffff');
    c.restore();
  }

  function palmPrint(c,age,second) {
    const alpha=envelope(age,-.123,-.018,.027,.167);
    if(!alpha) return;
    const u=smooth((age+.127)/.298), size=(.59+.69*u)*(second?1.17:1);
    c.save();
    c.globalAlpha*=alpha;
    c.translate(48+122*u,-18+(second?1:-1)*17*sin(PI*u));
    c.rotate(.28-.19*u);
    c.scale(size,size);
    glow(c,0,0,97,111,'#4bffff',.8);
    const tint=gradient(c,-9,-64,8,46,'#fffef1','#99ffff','#168dfbea','#0054d551');
    c.beginPath();
    c.moveTo(-16,45);
    c.bezierCurveTo(-16,27,-28,25,-30,7);
    c.lineTo(-38,-27);
    c.bezierCurveTo(-39,-37,-31,-39,-28,-30);
    c.lineTo(-21,-11);
    c.lineTo(-27,-48);
    c.bezierCurveTo(-28,-59,-17,-60,-16,-51);
    c.lineTo(-10,-18);
    c.lineTo(-11,-60);
    c.bezierCurveTo(-11,-71,1,-71,1,-60);
    c.lineTo(3,-18);
    c.lineTo(9,-52);
    c.bezierCurveTo(12,-63,23,-59,21,-48);
    c.lineTo(17,-6);
    c.bezierCurveTo(20,1,29,-21,41,-17);
    c.bezierCurveTo(49,-13,36,-7,31,4);
    c.quadraticCurveTo(14,24,16,42);
    c.fillStyle=tint;
    c.fill();
    c.lineWidth=3.2;
    c.strokeStyle='#eaffff';
    c.stroke();
    oval(c,-3,4,17,17,'#a4ffff',1.7);
    if(!reduced?.matches){
      // The two hands turn the water in opposite directions.
      for(let j=0;j<3;j++){
        const a=(second?-1:1)*age*9+TAU*j/3;
        oval(c,-3,4,27,28,'#ddffff',2.3,a,a+1.22);
        tear(c,-3+28*cos(a),4+28*sin(a),3.7,a+.13);
      }
    }
    tear(c,-3,6,7,-.22);
    flare(c,6,-9,15,'#90ffff');
    c.restore();
  }

  // Palm impacts are radial. Mirrored crests travel all the way across
  // both sides of the hitbox even when the fighter is facing left.
  B.tidalPalm=function(c,f) {
    const t=f.actionTime;
    c.save();
    c.lineCap='round';
    c.lineJoin='round';
    c.globalAlpha*=unit(f.lock/.095);
    for (const [j,n] of [.18,.41].entries()) {
      const age=t-n;
      if(age<-.175 || age>.27) continue;
      const expand=smooth((age+.165)/.165), force=1-smooth(age/.27);
      const r=246*expand;
      c.save();
      c.globalAlpha*=force*unit(expand*2);
      const wave=gradient(c,-r,0,r,0,'#00eaff','#0064e9','#b2ffff','#098cff','#62ffff');
      glow(c,48,-15,130,123,'#1edaff',.81);
      oval(c,0,0,r,r,wave,4);
      oval(c,0,0,r*.95,r*.95,'#f0ffff98',1.8);
      for(const side of [-1,1]) {
        const a=PI*(side===1?0:1)+t*4;
        oval(c,0,0,r,r,'#ebffff',7,a,a+1.14);
        if(!reduced?.matches)for(let k=0;k<9;k++){
          const theta=a-1.4+k*.16, d=r*(.89+.045*sin(k+9*age));
          const x=d*cos(theta),y=d*sin(theta);
          tear(c,x,y,(2+.55*k)*expand,theta+.12);
          if(k===7)flare(c,x,y,13*force,'#62faff');
        }
        crest(c,side*r*.72,77,r*.49,(j?143:101)*expand,side,t);
      }
      oval(c,0,71,r*1.07,21*expand,'#6cfdff',3);
      palmPrint(c,age,j===1);
      spray(c,74,-15,age,152,13,false);
      c.restore();
    }
    c.restore();
  };
  B.tidalStrike=function(c,s,combo) {
    const n=combo===3?1.2:combo===2?.87:1;
    c.save();
    c.scale(n,n);
    c.rotate((s-.58)*(combo===2?-.69:1.08));
    c.beginPath();
    c.moveTo(14,-65);
    c.bezierCurveTo(88,-63,151,-7,60,47);
    c.bezierCurveTo(113,-7,66,-33,14,-65);
    c.fillStyle=gradient(c,26,-46,109,7,'#1675ef00','#0082ff','#58ffff',white);
    c.fill();
    c.strokeStyle='#d3ffff';
    c.lineWidth=1.7;
    c.stroke();
    for(let i=0;i<7;i++) {
      const a=(i-3)*.27;
      tear(c,23+cos(a)*(64+29*s),sin(a)*(79+27*s),2+seed(i)*3,a-1.47);
    }
    c.restore();
  };

  function flood(c,{m,t,p,front,hot}) {
    const [first,second,last]=m.times;
    const [inner,middle,outer]=m.radii;
    const age=t-last, burst=ease((age+.058)/.23);
    const pull=smooth((t-first)/(last-first));
    const ground=44;
    if(front) {
      for(const side of [-1,1]) {
        spray(c,side*118,ground,t-first,186,12,true);
        spray(c,side*85,ground,t-second,228,11,true);
        spray(c,side*112,ground,age,318,18,true);
      }
      const r=inner*smooth(t/first)+(outer-inner)*burst;
      oval(c,0,ground,r,24+12*p,'#83faff',3,0,PI);
      oval(c,0,ground-2,r*.92,20+11*p,'#fbffff',1.7,0,PI);
      return;
    }
    // Refracted blue light travels down behind the face rather than
    // whitening the entire arena on contact.
    const span=inner+(middle-inner)*pull;
    const sky=gradient(c,0,-457,0,151,'#0068ed00','#062e86a2','#0046b4df','#008df2aa','#0050b800');
    oval(c,0,-57,span+85,390,sky);
    glow(c,0,-76,span*1.18,328,'#138bff',.62+.35*p);
    glow(c,0,ground,span+144,69,hot,.87);
    for(let i=0;i<18;i++) {
      const x=(seed(i)-.5)*span*2, y=-435+135*seed(i+9);
      const w=5+29*seed(i+2);
      const beam=gradient(c,x,y,x,ground,'#55cdff00','#76e6ff42','#3bafff00');
      polygon(c,beam,x,y,x+w,y,x*.59+3*w,ground,x*.59-w,ground);
    }
    // Surface ripples mark each pulse's reach. Thin arcs above and below
    // the deck indicate the vertical part of the circular hit area.
    for(let j=0;j<3;j++) {
      const s=t-m.times[j], r=m.radii[j]*ease((s+.19)/.19);
      if(s<-.18 || s>.32) continue;
      c.save();
      c.globalAlpha*=envelope(s,-.19,-.02,.04,.32);
      oval(c,0,ground,r,r*.111,'#094ae6',10);
      oval(c,0,ground,r,r*.111,hot,4.6);
      oval(c,0,-12,r,r,'#76efff98',2);
      for(let i=0;i<3;i++){
        const a=TAU*i/3+t;
        oval(c,0,-12,r,r,white,3.2,a,a+.61);
      }
      c.restore();
    }
    // The first two hits draw objects inward. The spiral tightens before
    // the final release and reverses as the blast travels away.
    for(let i=0;i<25;i++) {
      const u=fract(seed(i)+t*(.81+.71*seed(i+3)));
      const a=i*2.41+t*2.1+u*.94;
      const d=(.18+.82*(1-u)**1.2)*span+burst*(108+180*seed(i));
      const x=d*cos(a),y=ground-31+d*.39*sin(a)-u*144;
      stroke(c,'#a3fcff83',1+2*seed(i+7),[x+cos(a-.75)*54,y+12+sin(a-.75)*21,x,y]);
      tear(c,x,y,1.6+4.4*seed(i+22),a+.68);
    }
    for(const side of [-1,1]) {
      cascade(c,side,t,first,second);
      spray(c,side*124,ground,t-first,225,17,false);
      spray(c,side*79,ground,t-second,264,16,false);
      for(const [j,n] of [first,second].entries()){
        const s=t-n, swell=envelope(s,-.105,.055,.15,.398);
        const x=(j?middle:inner)*(.92-.74*ease(s/.395));
        crest(c,side*x,ground,(j?275:224)*swell,(j?243:152)*swell,-side,t+.2*j);
      }
    }
    // A single suspended tear drops through the gathered current.
    const held=envelope(t,second-.1,second+.14,last-.058,last+.04);
    if(held>0) {
      const high=unit((t-second+.11)/.31), fall=unit((age+.18)/.18)**2;
      const y=ground-302*ease(high)*(1-fall), r=(59+7*sin(19*t))*held;
      glow(c,0,y,170*held,193*held,'#1feaff');
      if(!reduced?.matches){
        c.save();
        c.translate(0,y);
        c.rotate(-.23);
        for(let i=0;i<2;i++){
          const a=i*PI+6*t;
          oval(c,0,0,r*1.74,r*.53,'#6dffff99',5,a,a+2);
          oval(c,0,0,r*1.74,r*.53,white,1.9,a,a+1.7);
          flare(c,cos(a)*r*1.74,sin(a)*r*.53,18*held,hot);
        }
        c.restore();
      }
      tear(c,0,y,r);
      flare(c,-r*.57,y-r*.18,44*held,hot);
    }
    if(age<-.063) return;
    const kick=envelope(age,-.063,.062,.122,.39);
    const surge=unit((age+.05)/.358);
    glow(c,0,-74,388,275,'#acffff',kick);
    for(const side of [-1,1]) {
      // A fan of narrow jets and an outer breaking wall.
      c.save();
      c.scale(side,1);
      for(let i=0;i<8;i++) {
        const x=56+i*53+seed(i)*63;
        const h=(391-192*i/8+94*seed(i+8))*kick;
        const endX=x*burst, top=ground-h;
        const arc=(22+42*seed(i+19))*kick;
        const foam=gradient(c,0,top,0,ground,'#f4ffff','#43e7ff','#087ffdbb','#0057de32');
        c.beginPath();
        c.moveTo(20,ground);
        c.bezierCurveTo(endX*.42,ground-h*.4,endX*.51,top-arc*.3,endX,top);
        c.bezierCurveTo(endX*.76,top+arc*.42,endX*.71,ground-h*.38,endX*.63+31,ground);
        c.fillStyle=foam;
        c.fill();
        c.beginPath();
        c.moveTo(39,ground-7);
        c.bezierCurveTo(endX*.43,ground-h*.41,endX*.57,top-arc*.3,endX,top);
        c.strokeStyle='#9effffb8';
        c.lineWidth=1+2*kick;
        c.stroke();
        for(let j=0;j<4;j++){
          const z=fract(3.2*t+j*.25+i*.18);
          const dx=arc*z, dy=arc*z*z*1.45;
          tear(c,endX+dx,top+dy,(2+7*seed(i+j))*(1-.61*z),-1.52+1.34*z);
        }
        if(i%3===0) flare(c,endX,top,19*kick,hot);
      }
      c.restore();
      crest(c,side*outer*burst*.79,ground,299*kick,(261-92*surge)*kick,side,t);
      spray(c,side*94,ground,age,428,24,false);
    }
    if(kick>.12) {
      const r=outer*burst;
      oval(c,0,-25,r,r*.73,'#85fbff9c',11*kick);
      oval(c,0,-25,r,r*.73,white,3*kick);
    }
  }

  // Residual motion is anchored at the original point of impact, so a
  // launched opponent leaves the mark behind. The same motif closes a
  // signature move and the last hit of its corresponding ultimate.
  B.skillEcho=(c,e)=>{
    if(reduced?.matches)return;
    const s=unit(e.age/e.life),q=ease(s),[shade,hot]=colors[e.id];
    c.save();
    c.translate(e.x,e.y);
    c.scale(e.dir*e.size,e.size);
    c.lineCap=c.lineJoin='round';
    c.globalAlpha*=smooth(s/.12)*(1-smooth((s-.54)/.46));
    const r=37+67*q;
    if(e.id==='tim'){
      const h=51+23*q;
      brackets(c,0,0,h*1.51,h,hot);
      glow(c,0,0,218,17,hot,.8*(1-s));
      for(let j=0;j<6;j++){
        c.rotate(TAU/6);
        const a=.28*q;
        oval(c,0,0,h*.83,h*.83,shade,5,a,a+.76);
        oval(c,0,0,h*.82,h*.82,white,2,a,a+.55);
      }
      flare(c,0,0,52*(1-s),hot);
    }else if(e.id==='bao'){
      for(const sign of [-1,1]){
        c.save();
        c.scale(sign,1);
        for(let i=0;i<4;i++){
          const x=(i+1)*33*q,y=-sin(PI*s)*(115-16*i);
          const flame=gradient(c,0,y,0,0,'#fff8b6','#ff8a05','#ff124c80');
          polygon(c,flame,x-24,0,x-8,y*.52,x+27,y,x+20,y*.52,x+32,-5);
          light(c,hot,3,x-15,-9,x+8,y*.61,x+3,y*.5,x+22,y*.9);
        }
        c.restore();
      }
    }else if(e.id==='lin'){
      for(let i=0;i<5;i++){
        const x=(i-2)*48*q, y=48*s*s-(.83+.25*sin(i*5))*143*sin(s*PI*.8);
        stroke(c,hot+'a9',2,[x*.85,y+40,x,y]);
        goldCoin(c,x,y,14+2*(i%2),s*7+i);
        if(i%2)flare(c,x+9,y-9,14,hot);
      }
    }else if(e.id==='he'){
      c.rotate(.38*q);
      for(let i=0;i<6;i++){
        c.rotate(PI/3);
        light(c,hot,3,r,0,r*.75,r*.433,r*.5,r*.866);
        const x=r+6;
        polygon(c,shade,x-8,0,x,-8,x+8,0,x,8);
        oval(c,x,0,4,4,white);
        stroke(c,'#90ffdc',2,[x+3,0,x+24,0,x+34,10]);
      }
    }else if(e.id==='tomato'){
      for(let i=0;i<10;i++){
        const a=i*TAU/10-.09, d=r*(.7+.55*seed(i));
        c.save();
        c.translate(d*cos(a),d*sin(a)*.8+53*s*s);
        c.rotate(a+s*.5);
        if(i%3===0){
          polygon(c,'#28832b',-17,0,0,-9,18,0,1,10);
          stroke(c,'#d7ff78',3,[-12,-1,11,0]);
        }else{
          oval(c,0,0,21,10,shade);
          oval(c,2,-2,17,7,hot);
          oval(c,7,-4,5,2,white);
        }
        c.restore();
      }
    }else if(e.id==='luo'){
      const rim=140*q;
      c.scale(1,.42);
      for(let i=0;i<12;i++){
        c.rotate(PI/6);
        oval(c,0,0,rim,rim,shade,10,0,.47);
        oval(c,0,0,rim,rim,hot,4,0,.45);
        stroke(c,white,4,[rim-11,0,rim-20,0]);
      }
      light(c,hot,4,-rim,.07*rim,-rim*.48,-22,-10,4,48,-12,rim,0);
    }else if(e.id==='tiger'){
      for(let i=0;i<3;i++){
        c.save();
        c.translate(i*23-28,25-i*8);
        c.rotate(.42);
        const y=-192*q,tail=36-101*s*s;
        polygon(c,shade,-16,tail,0,y*.56,34,y,13,y*.62,7,tail);
        polygon(c,hot,-9,tail,3,y*.56,29,y*.94,9,y*.62);
        stroke(c,white,2,[-6,tail,7,y*.62,26,y*.9]);
        c.restore();
      }
    }else if(e.id==='bunny'){
      for(let i=0;i<3;i++){
        const points=[];
        for(let j=0;j<=36;j++){
          const a=TAU*j/36,d=r*(1+i*.24)+12*sin(a*6+s*8+i);
          points.push(d*cos(a),d*sin(a)*.68);
        }
        stroke(c,[shade,white,hot][i],3,points);
      }
      for(const dir of [-1,1])note(c,dir*r*1.36,-48*q,dir*.27,hot);
    }else if(e.id==='zhao'){
      // The falling stream breaks into horizontal ripples under the victim.
      for(let i=0;i<3;i++){
        const d=r*(1+.27*i);
        oval(c,0,0,d,d*.18,i===1?white:hot,3);
        for(const side of [-1,1]){
          const x=side*d*.8,y=-(124-24*i)*sin(PI*s);
          c.beginPath();
          c.moveTo(side*23,0);
          c.quadraticCurveTo(.68*x,.26*y,x,y);
          c.strokeStyle=gradient(c,0,y,0,0,white,'#41efff',shade+'42');
          c.lineWidth=7-4*s;
          c.stroke();
          tear(c,x,y,7-2*s,-side*.39);
        }
      }
    }
    c.restore();
  };
  const styles={tim:shutter,bao:fissure,lin:bull,he:magnetic,tomato:barrage,luo:gavel,tiger:rush,bunny:encore,zhao:flood};
  const live = f => f.stocks!==0 && !f.respawn;
  const isCasting = f => live(f) && f.action==='ult' && f.char.finisher && styles[f.char.id];

  function announce(c,f,x,y) {
    const [shade,hot]=colors[f.char.id];
    const t=f.actionTime, enter=ease(t/.117), exit=smooth((t-.60)/.18);
    c.save();
    c.globalAlpha*=enter*(1-exit);
    c.translate(x-8*(1-enter)+8*exit,y);
    c.transform(1,-.034,-.17,1,0,0);
    const bg=gradient(c,-162,0,162,0,shade,ink,'#0f1336',ink,shade);
    polygon(c,ink,-174,21,-152,-33,151,-33,168,27,119,35,-134,35);
    polygon(c,bg,-179,-30,178,-30,139,-3,170,3,115,29,-158,29,-132,9,-184,17,-145,-11);
    polygon(c,hot,-182,-30,-122,-36,175,-30,106,-27);
    polygon(c,hot,-160,28,102,28,178,14,125,33,-63,34);
    for(const side of [-1,1]) {
      polygon(c,hot,side*131,-17,side*155,-18,side*124,11,side*144,9,side*101,28);
    }
    c.lineJoin='round';
    c.textAlign='center';
    c.textBaseline='middle';
    c.font='1000 49px "Microsoft YaHei","PingFang SC",sans-serif';
    c.lineWidth=9;
    c.strokeStyle=ink;
    c.strokeText(f.char.ultimate,0,2,208);
    c.fillStyle=gradient(c,0,-23,0,24,white,white,hot);
    c.fillText(f.char.ultimate,0,1,208);
    flare(c,116,-23,22,hot);
    c.restore();
  }

  // Draw the announcement after the world transform has been restored.
  // Reserve each banner in the same screen-space layout used by nameplates.
  B.drawUltimateNames = function(c,game,zones,view) {
    if (game.over) return;
    const active=game.fighters.filter(f=>isCasting(f) && f.actionTime<.78);
    if(!active.length) return;
    const top=view.hints || view.notice ? 246 : 144;
    const spots=[[600,top],[1000,top],[600,top+94],[1000,top+94],
      [204,top],[1396,top],[204,top+94],[1396,top+94]];
    if (active.length===1) spots.unshift([800,top],[800,top+94]);
    const clear=([x,y])=>!zones.some(z =>
      x-195<z.r && x+195>z.l && y-45<z.b && y+45>z.t);
    for(const f of active) {
      const tip=(f.x+f.face*f.char.finisher.forward)*view.z+view.x;
      let i=spots.findIndex(pt => clear(pt) &&
        (f.char.id!=='lin' || abs(tip-pt[0])>225 || abs((f.y-570)*view.z+view.y-pt[1])>155));
      if(i===-1) i=spots.findIndex(clear);
      // The four central slots always fit between the mobile scorecards.
      if(i===-1) i=0;
      const [x,y]=spots.splice(i,1)[0];
      announce(c,f,x,y);
      zones.push({l:x-195,t:y-45,r:x+195,b:y+45});
    }
  };

  B.ultimateFX=function(c,game,front=false) {
    if(!game.fighters.some(isCasting)) return;
    const casters=game.fighters.filter(isCasting);
    c.save();
    c.lineJoin='round';
    c.lineCap='round';
    if(!front) {
      // Only one exposure change even when multiple ultimates overlap.
      const dim=max(...casters.map(f => min(smooth(f.actionTime/.12),
        smooth((f.char.finisher.duration-f.actionTime)/.24))));
      const vignette=c.createRadialGradient(800,467,132,800,467,962);
      vignette.addColorStop(0,'#0816408f');
      vignette.addColorStop(1,'#020724dc');
      c.save();
      c.globalAlpha*=dim;
      c.fillStyle=vignette;
      c.fillRect(-30,-30,1660,960);
      c.restore();
    } else {
      // Sparse near-side sparks are masked around every head, including
      // targets caught at the far edge of a finishing move.
      for(const f of game.fighters) if(live(f)) {
        c.beginPath();
        c.rect(-50,-50,1700,1000);
        c.moveTo(f.x+69,f.y-132);
        c.ellipse(f.x,f.y-132,69,54,0,0,TAU);
        c.clip('evenodd');
      }
    }
    for(const f of casters) {
      const m=f.char.finisher,t=f.actionTime;
      const p=max(...m.times.map((n,i) =>
        envelope(t,n-.075,n,n+.039,n+.21)*(i===2?1:.74)));
      const hot=colors[f.char.id][1];
      c.save();
      c.globalAlpha*=smooth(t/.077)*smooth((m.duration-t)/.164);
      c.translate(f.x,f.y-50);
      c.scale(f.face,1);
      styles[f.char.id](c,{m,t,p,front,hot});
      c.restore();
    }
    c.restore();
  };
})();
