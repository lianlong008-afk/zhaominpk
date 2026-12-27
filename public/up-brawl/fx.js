(() => {
  'use strict';
  const B = globalThis.Brawl ||= {};
  const { sin, cos, PI, abs, min, max } = Math;
  const TAU = 2 * PI, ink = '#0a1240', paper = '#fffef0', gold = '#ffda24';
  const unit = x => max(0, min(1, x));
  const ease = x => 1 - (1 - unit(x)) ** 3;
  const active = f => f.stocks > 0 && !f.respawn;
  const hue = f => f.char.color || '#29cfff';
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const accents={
    tim:'#76ffff',bao:'#ffb320',lin:'#ffef6c',he:'#87fffc',tomato:'#ffc23b',
    luo:'#ffe399',tiger:'#ffef62',bunny:'#ffcaff',zhao:'#9bffff'
  };

  function poly(c, fill, ...points) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
    c.closePath();
    c.fill();
  }
  function oval(c, color, x, y, w, h = w, line = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, TAU);
    if (line) {
      c.lineWidth = line;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function star(c, color, radius, n, spike, rotation) {
    c.beginPath();
    for (let i = 0; i < 2*n; ++i) {
      const a = rotation + PI*i/n;
      const r = i % 2 ? radius*spike : radius*(.9+.2*cos(6*a));
      c.lineTo(cos(a)*r, sin(a)*r);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }

  // Cache the directional edge lighting and the hit flash once per pose.
  // A missing action frame can be loaded later without invalidating the idle one.
  const cache = new WeakMap();
  function soles(c, img, ratio) {
    // For all tilts used here |angle| < 90 degrees, so one sample per
    // column of the lower silhouette is enough to plant a foot on the deck.
    // Loose images loaded via file:// can only rely on the authored baseline.
    if (globalThis.location?.protocol==='file:' && img.src?.startsWith('file:')) return null;
    try {
      const rgba = c.getImageData(0,0,240,240).data;
      const points = [];
      for (let x=8; x<232; x+=2) {
        for (let y=231; y>=8; y--) {
          if (rgba[(240*y+x)*4+3]<128) continue;
          points.push((x-120)*frameSize/240*ratio, ((y+1)*frameSize/240-baseline)*ratio);
          break;
        }
      }
      return points.length ? points : null;
    } catch {
      return null;
    }
  }
  function sprite(img,ratio=1) {
    if (!img || !img.width || img.complete === false || img.naturalWidth === 0) return null;
    if (cache.has(img)) return cache.get(img);
    function layer() {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 240;
      return canvas.getContext('2d');
    }
    const flash = layer(), normal = layer();
    flash.drawImage(img, 8, 8, 224, 224);
    flash.globalCompositeOperation = 'source-in';
    flash.fillStyle = paper;
    flash.fillRect(0, 0, 240, 240);
    // Cool occlusion along the lower contour and a thin sky reflection on
    // the lit side. No solid border around the hair or oversized gloves.
    normal.save();
    normal.shadowColor = 'rgba(7,14,44,.68)';
    normal.shadowOffsetY = 1.8;
    normal.shadowBlur = 4;
    normal.drawImage(img, 8, 8, 224, 224);
    normal.restore();
    normal.save();
    normal.globalCompositeOperation = 'destination-over';
    normal.globalAlpha = .58;
    normal.drawImage(flash.canvas, -1.15, -1.4);
    normal.restore();
    const pair = { normal:normal.canvas, flash:flash.canvas, soles:soles(flash,img,ratio),
      width:frameSize*ratio, base:baseline*ratio };
    cache.set(img, pair);
    return pair;
  }

  // All eight source poses have a 400 px artboard with the sole at y=388.
  // The light cache adds 8 px of padding on each side of its 224 px content.
  const height = 164, center = height/2;
  const scale = height / 372;
  const bossDensity = 2.05, bossScale = 1 / (bossDensity*scale);
  const frameSize = scale * 400 * 240 / 224;
  const baseline = scale * (388 + 400 * 8 / 224);
  const smooth = v => unit(v) ** 2 * (3 - 2 * unit(v));
  const envelope = (t, start, peak, release, end) =>
    ease((t-start)/(peak-start)) * (1-smooth((t-release)/(end-release)));

  function pose(f, time, contactTime) {
    const t = f.actionTime, id = f.char.id, air = !f.grounded;
    let frame = air ? '-jump' : '', tilt = 0, x = 0, flash = 0, down = 0, lift = 0;
    switch (f.action) {
      case 'run': {
        // Load, drive and pass. Draw the second stride only when supplied.
        const phase = t*[4.65,4.2,4.77,4.56,5,4.02,4.86,5.1,4.84][f.char.i]-.22;
        const stride = sin(TAU*phase);
        frame = stride<0 ? '-step' : '-run';
        tilt = .015 + .017*stride + .021*(1-ease(t/.18));
        x = -1.55*cos(phase*TAU*2);
        // Brief flight phase between contacts, synchronized to the longer step.
        lift = 3.3*max(0,stride)**2 * unit(abs(f.vx)/340);
        if (id==='zhao') {
          tilt += .055+.038*stride;
          x += 3.4*stride;
          lift = 6.3*stride*stride;
        }
        break;
      }
      case 'jump':
      case 'fall':
        // The engine supplies the parabola; the knees open toward the landing.
        tilt = .05*f.vx*f.face/450 + .068*unit(f.vy/900) - .085*unit(-f.vy/850);
        if (f.vy>710) frame = abs(f.vx)>265 ? '-step' : '';
        break;
      case 'attack': {
        if (id==='zhao') {
          const low=f.combo===2, last=f.combo===3;
          const wind=envelope(t,-.003,.031,.034,.086);
          const thrust=envelope(t,.037,.087,.127,last?.412:.255);
          if(thrust>.18) frame=last?'-kick':'-punch';
          x=(last?20:12)*thrust-(last?9:5)*wind;
          tilt=(low?.21:last?-.125:.095)*thrust-(low?.04:.074)*wind;
          if (last) lift=12*sin(PI*unit((t-.045)/.235));
          break;
        }
        // Distinct jab, advancing straight and side kick, all active at 64 ms.
        const kick = (f.combo===3 && [0,2,4,7].includes(f.char.i)) ||
          (f.combo===2 && [2,6].includes(f.char.i)) || (air && f.angle!==0);
        const second = f.combo === 2;
        const impact = envelope(t,.037,.077,kick ? .176 : .132,kick ? .38 : .246);
        const load = envelope(t,-.008,.03,.034,.071);
        if (impact>.23) frame = kick ? '-kick' : '-punch';
        x = (kick ? 16 : second ? 12 : 8)*impact - (kick ? 6 : 3.5)*load;
        tilt = -.032*load + (air ? f.angle*.32 : second ? .038 : .013)*impact;
        break;
      }
      case 'counter': {
        const m=f.counter, hit=envelope(t,0,m.wind,m.wind+m.active,m.duration);
        const leg=id==='lin', palm=['he','bunny','zhao'].includes(id);
        frame=hit>.24?(leg?'-kick':palm?'-special':'-punch'):air?'-jump':'-step';
        x=(leg?17:12)*hit-5*(1-smooth(t/m.wind));
        tilt=(leg?-.13:.15)*hit;
        break;
      }
      case 'chain': {
        const m=f.branch;
        const active=envelope(t,0,m.wind,m.wind+.06,m.duration);
        const up=m.id==='rise', sweep=m.id==='break';
        const kick=(sweep&&[4,6].includes(f.char.i))||(up&&[2,6].includes(f.char.i));
        frame=active>.18?(kick?'-kick':[1,6,8].includes(f.char.i)?'-punch':'-special'):air?'-jump':'-step';
        tilt=(up?-.19:kick?-.11:.16)*active;
        x=(sweep?8:12)*active;
        break;
      }
      case 'charge':
      case 'heavy': {
        // Match the live wind-up and active frames even with the baked poses.
        const up=f.angle<0, hold=f.action==='charge', q=unit(f.charge||0);
        const load=hold?smooth(t/.074):1-smooth(t/.10);
        const hit=hold?0:envelope(t,.028,.103,.167,.42);
        const kick=id==='lin'||id==='bunny';
        frame=hit>.23?(kick?'-kick':'-punch'):load>.13?'-step':air?'-jump':'';
        x=(up?9:16+6*q)*hit-(5+8*q)*load;
        tilt=(up?-.25:kick?-.086:.14)*hit-(.07+.04*q)*load;
        if(up&&!air)lift=7*hit;
        break;
      }
      case 'stomp': {
        const drive=f.pulse?1-smooth(t/.30):smooth((t-.06)/.08);
        frame=f.pulse?(drive>.43?'-step':''):(drive>.5?'-run':'-jump');
        tilt=drive*(f.pulse?.204:-.16);
        break;
      }
      case 'pickup':
        frame = '-step';
        tilt = .26*sin(PI*unit(t/.21));
        break;
      case 'toss':
      case 'grab':
      case 'throw': {
        const drive=envelope(t,.026,.095,.16,.36);
        frame = drive>.2 ? '-punch' : '-step';
        x=drive*13;
        tilt=.13*drive+(f.angle||0)*drive*.22;
        if (id==='zhao' && f.action==='throw') {
          tilt += .15*drive-.16*envelope(t,0,.027,.044,.114);
          x += 8*drive;
        }
        break;
      }
      case 'carry':
        frame = '-step';
        tilt = -.13+.018*sin(time*11);
        break;
      case 'caught':
        frame = '-hit';
        tilt = -1.43*smooth(t/.23);
        lift = 3*sin(time*16)-17*smooth(t/.23);
        break;
      case 'escape':
        frame = air ? '-jump' : '-step';
        tilt = -.3*sin(PI*unit(t/.23));
        break;
      case 'dodge': {
        // Slip past the opponent with a planted drive instead of somersaulting.
        const drive = sin(PI*unit(t/.2));
        frame = air ? '-jump' : drive>.5 ? '-run' : '-step';
        tilt = (air ? .18 : .09)*drive;
        x = 6*drive;
        break;
      }
      case 'special':
        if (id==='zhao') {
          const load=envelope(t,0,.087,.112,.186);
          const first=envelope(t,.113,.18,.209,.345);
          const second=envelope(t,.316,.41,.45,.632);
          x=12*first+17*second-7*load;
          tilt=.112*first-.097*load-.092*second;
          lift=7*sin(PI*unit((t-.335)/.21));
        } else if (f.char.kind === 'slam') {
          if (air) {
            frame = f.vy > 800 ? '-special' : '-jump';
            tilt = -.075 + .19*unit(f.vy/1200);
          } else {
            const weight = smooth(f.lock/.175);
            const contact = sin(PI*unit((.26-f.lock)/.115));
            if (weight > .16) frame = '-special';
            tilt = .013*weight+.029*contact;
            x = 6*weight+4*contact;
          }
        } else if (f.char.kind === 'dash') {
          const rising = id === 'tiger';
          const drive = envelope(t,.014,.084,.235,rising ? .46 : .404);
          if (t < .045) frame = '-run';
          else if (drive>.18) frame = '-special';
          else if (!air && f.lock>.035) frame = '-step';
          tilt = rising && air ? -.112*drive : .023*drive;
          x = drive*(rising ? 4 : 10);
        } else if (f.char.kind === 'projectile') {
          const volley = id === 'tomato';
          const peak = volley ? .10+.15*min(2,max(0,Math.floor((t-.035)/.15))) : .15;
          const load = envelope(t,peak-.105,peak-.06,peak-.041,peak);
          const toss = envelope(t,peak-.044,peak,peak+.022,peak+(volley ? .092 : .19));
          const recoil = envelope(t,peak,peak+.041,peak+.043,peak+(volley ? .093 : .165));
          // Hold the throwing or camera stance through the volley. Show the
          // individual releases with separate forward drives and recoil.
          if (t>(volley ? .046 : .055) && f.lock>.078) frame = '-special';
          x = 8*toss-4*load-5*recoil;
          tilt = .024*toss-.031*load-.018*recoil;
        } else {
          const peak = id==='he' ? .18 : .13;
          const load = envelope(t,.002,peak-.07,peak-.045,peak);
          const wave = envelope(t,peak-.055,peak,peak+.035,peak+.175)
            + (id==='bunny' ? envelope(t,.304,.36,.435,.564) : 0);
          if (t>peak-.06 && f.lock>.105) frame = '-special';
          tilt = .025*wave-.032*load;
          x = 8*wave-4*load;
        }
        break;
      case 'ult': {
        const times=f.char.finisher.times;
        const load = envelope(t,0,.085,.11,times[0]);
        const drive = max(...times.map(n=>envelope(t,n-.096,n,n+.059,n+.18)));
        if (t>.09 && f.lock>.105) frame = id==='tiger' && f.pulse<2 ? '-punch' : '-special';
        x = -6*load+11*drive;
        tilt = -.04*load+.033*drive;
        if(id==='zhao') {
          const rise=envelope(t,.063,.48,.815,times[2]);
          lift=rise*(24+3*sin(t*16));
          x=6*drive-5*load;
          tilt=.103*load-.105*rise+.081*drive;
        }
        break;
      }
      case 'down':
      case 'hit': {
        const push = f.vx*f.face;
        const dir = push>0 ? 1 : -1;
        frame = '-hit';
        flash = .67*(1-unit(t/.084));
        tilt = dir*(.067+.215*unit(abs(push)/850))*ease(t/.112);
        if(f.thrownTime>0 && air) tilt+=dir*TAU*smooth(t/.34);
        if (f.grounded && (f.action === 'down' || t+f.stun>.21)) {
          down = ease((contactTime ?? t)/.092)*smooth((f.stun || f.lock)/.11);
          tilt += (-1.52-tilt)*down;
          if (down<.1 && f.lock<.035) frame = '';
        }
        break;
      }
      default: {
        const breath = time*3.7+f.index*1.62;
        tilt = .011*sin(breath) + .004*sin(2*breath-.4);
        x = .85*sin(breath-.5);
      }
    }
    const outfit = id==='zhao' ? '-'+(f.char.skin ?? 0) : '';
    const img = key => sprite(B.images?.[id+outfit+key],outfit ? bossScale : 1);
    const fallback = frame==='-step' ? '-run' :
      frame==='-kick' || frame==='-special' ? '-punch' : '';
    let image;
    if (id==='zhao') {
      // These frames include the full pose from the 3D rig, including its
      // lean and crouch. Only add a small amount of follow-through.
      const a=f.action;
      if (a==='special') frame=t<.09 || f.lock<.09 ? '-step' : '-special';
      else if (['ult','carry','caught','throw','toss','grab','pickup','escape'].includes(a))
        frame='-'+a;
      image=img(frame);
      if (image && frame) {
        x*=.24;
        lift*=.24;
        if(a==='caught') {
          tilt=.022*sin(time*11);
          lift=1.4*sin(time*15);
        } else if(a!=='hit' && a!=='down') {
          tilt*=a==='run'?.46:.22;
        }
      }
      image ||= img('') || sprite(B.images?.['zhao-0'],bossScale);
    } else {
      image=img(frame) || (fallback && img(fallback)) || img('');
    }
    // Pin grounded pivots to the supporting foot. Airborne rotation is about
    // the pelvis. Never rescale an actor to fake impact, breathing or airtime.
    const hip = air ? 77 : 77*down;
    const support = frame==='-kick' ? -25 : frame==='-run' ? 49 : frame==='-step' ? -28 : Math.sign(tilt)*36;
    const heel = air ? 0 : support*(1-down);
    let offset = 28*down;
    if (!air && image?.soles) {
      const pts = image.soles, s = sin(tilt), co = cos(tilt);
      offset = Infinity;
      for (let i=0; i<pts.length; i+=2)
        offset = min(offset, hip-(pts[i]-heel)*s-(pts[i+1]+hip)*co);
    }
    return { x:f.x+x*f.face, y:f.y+offset-lift, face:f.face, image, tilt, hip, heel, flash };
  }
  function paint(c, p, alpha = 1) {
    if (!p.image) return;
    c.save();
    c.translate(p.x, p.y);
    c.scale(p.face, 1);
    c.translate(p.heel, -p.hip);
    c.rotate(p.tilt);
    c.translate(-p.heel, p.hip);
    c.globalAlpha *= alpha;
    const {width,base}=p.image;
    c.drawImage(p.image.normal, -width/2, -base, width, width);
    if (p.flash > 0) {
      c.globalAlpha *= p.flash;
      c.drawImage(p.image.flash, -width/2, -base, width, width);
    }
    c.restore();
  }
  // Layer broad ambient occlusion and short, denser sole shadows. Cache the
  // soft falloff, then change its projection as a fighter leaves the ground.
  let shade;
  function penumbra(c, x, y, rx, ry, opacity) {
    if (!shade) {
      shade = document.createElement('canvas');
      shade.width = 256;
      shade.height = 64;
      const s = shade.getContext('2d');
      s.scale(1,.25);
      const g = s.createRadialGradient(128,128,0,128,128,128);
      g.addColorStop(0,'rgba(4,10,31,.98)');
      g.addColorStop(.28,'rgba(7,13,39,.84)');
      g.addColorStop(.58,'rgba(10,20,48,.43)');
      g.addColorStop(1,'rgba(12,23,59,0)');
      s.fillStyle = g;
      s.fillRect(0,0,256,256);
    }
    c.globalAlpha = opacity;
    c.drawImage(shade, x-rx, y-ry, 2*rx, 2*ry);
  }
  function shadow(c, f, stage, pose) {
    let delta = Infinity, deck;
    for (const p of stage.platforms) {
      if (p.x-14 <= f.x && f.x <= p.x+p.w+14 && p.y >= f.y && p.y-f.y<delta) {
        delta = p.y-f.y;
        deck = p;
      }
    }
    if (!deck || delta >= 440) return;
    const flight = unit(delta/440);
    c.save();
    c.beginPath();
    c.rect(deck.x,deck.y-(deck===stage.platforms[0]?24:15),deck.w,deck===stage.platforms[0]?29:20);
    c.clip();
    penumbra(c, f.x+6, deck.y-5, 87+20*flight, 14+7*flight, .6*(1-flight));
    if (f.grounded) {
      const points = pose.image?.soles;
      if (points) {
        const s = sin(pose.tilt), co = cos(pose.tilt);
        // Project just the parts of the shoe profiles nearest the platform.
        let left = Infinity, right = -Infinity;
        for (let i=0; i<points.length; i+=2) {
          const x = points[i]-pose.heel, y = points[i+1]+pose.hip;
          if (pose.y-pose.hip+x*s+y*co < deck.y-6) continue;
          const contact = pose.x + pose.face*(pose.heel+x*co-y*s);
          left = min(left, contact);
          right = max(right, contact);
        }
        if (left < right) {
          const inset = min(16,(right-left)*.5);
          penumbra(c,left+inset,deck.y-1,34,6,.65);
          if (right-left>38) penumbra(c,right-inset,deck.y-1,34,6,.65);
        }
      } else {
        penumbra(c,pose.x,deck.y-1,67,7,.66);
      }
    }
    c.restore();
  }
  function slash(c, color, length, thick) {
    c.beginPath();
    c.moveTo(length*.23,-85);
    c.bezierCurveTo(length*1.23,-52, length*1.13, 49, length*.38, 73);
    c.bezierCurveTo(length*1.08-thick, 38, length*1.07-thick, -42, length*.23,-85);
    c.fillStyle = color;
    c.fill();
  }
  function path(c, color, width, ...points) {
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i],points[i+1]);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function focus(c, r, light) {
    for (let i = 0; i < 4; ++i) {
      const points = [-r,-r*.55, -r,-r, -r*.55,-r];
      path(c,ink,7,...points);
      path(c,light,4,...points);
      c.rotate(PI/2);
    }
  }
  function coin(c, x, y, r) {
    oval(c,ink,x,y,r+2);
    oval(c,gold,x,y,r);
    oval(c,'#eb8c18',x,y,r*.77,r*.77,2);
    path(c,'#a95600',2,x-4,y-5,x,y,x+4,y-5);
    path(c,'#a95600',2,x,y-1,x,y+5);
    path(c,'#a95600',2,x-4,y+1,x+4,y+1);
  }
  function note(c, x, y) {
    c.save();
    c.translate(x,y);
    c.rotate(.18);
    for (const col of [ink,paper]) {
      const edge = col===ink ? 2 : 0;
      path(c,col,4+2*edge,-7,8,-7,-11,9,-16,9,3);
      oval(c,col,-12,8,7+edge,5+edge);
      oval(c,col,4,3,7+edge,5+edge);
    }
    c.restore();
  }
  // Each vocation leaves a distinct trail while its ability is active.
  // The effects sit behind the actor, leaving the contact frame visible.
  function signature(c, f) {
    const t = f.actionTime, id = f.char.id, power = f.action==='ult';
    c.save();
    c.globalAlpha *= unit(t/.045)*unit(f.lock/.09);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (id==='tim') {
      const r = 70-21*ease(t/.16);
      c.translate(88,-32);
      focus(c,r,paper);
      oval(c,'#ff253d',r-12,-r+12,6);
      if (t<.17) {
        oval(c,paper,0,0,21,21,2);
        path(c,ink,3,0,-9,0,9);
        path(c,ink,3,-9,0,9,0);
      }
    } else if (id==='bao') {
      // Headset waveform rises on the way up, slams into the floor on impact.
      c.translate(0,f.grounded?31:-6);
      for (const side of [-1,1]) {
        c.save();
        c.scale(side,1);
        for (let i = 0; i < 7; i++) {
          const x = 65+i*14;
          const amp = (11+38*(.5+.5*cos(22*t-i*1.6)))*(1-i*.067);
          path(c,ink,11,x,0,x,-amp);
          path(c,i%2 ? '#ff3039' : '#ff9616',7,x,0,x,-amp);
          path(c,paper,5,x,-amp,x,-amp+2);
        }
        poly(c,ink,48,14,145,4,138,17,163,15,113,38,116,25,54,35);
        poly(c,'#f71b39',54,18,137,10,130,20,150,18,119,33,121,21,60,31);
        c.restore();
      }
    } else if (id==='lin') {
      const x = -87 - ease(t/.23)*90;
      c.translate(x,33);
      for (let i = 0; i < 6; ++i) {
        const h = [17,36,28,48,61,49][i];
        path(c,ink,10,i*18,0,i*18,-h);
        path(c,gold,6,i*18,0,i*18,-h);
      }
      path(c,ink,10,-5,-26,23,-59,49,-43,104,-99);
      path(c,paper,5,-5,-26,23,-59,49,-43,104,-99);
      poly(c,ink,110,-108,104,-76,79,-99);
      poly(c,gold,106,-104,102,-86,88,-97);
      coin(c,24,-82-9*sin(18*t),16);
      coin(c,83,-39-10*cos(18*t),12);
    } else if (id==='he') {
      const r = 102+11*sin(22*t);
      c.rotate(t*1.9);
      for (let i = 0; i < 8; i++) {
        const pts = [39,0,r-24,0,r,-21,r+23,-21];
        path(c,ink,8,...pts);
        path(c,'#4dffd1',4,...pts);
        oval(c,ink,r+23,-21,8);
        oval(c,paper,r+23,-21,5);
        c.rotate(PI/4);
      }
    } else if (id==='tomato') {
      const phase = (t%.15)/.15;
      for (let j=0;j<3;j++) {
        const x = 69+phase*37+j*5, y = -12+(j-1)*(16+phase*19);
        poly(c,ink,x-16,y+1,x,y-6,x+6,y,x,y+5);
        poly(c,'#ff4d27',x-10,y+1,x,y-4,x+4,y,x,y+3);
      }
    } else if (id==='luo') {
      // Weighing pans flank the professor as the hand-drawn gavel falls.
      const lean = f.grounded ? 1 : cos(t*12);
      for (const side of [-1,1]) {
        const x = 92*side, y = -35+15*side*lean;
        path(c,ink,12,0,-35,x,y);
        path(c,gold,6,0,-35,x,y);
        path(c,ink,8,x-28,y+46,x,y,x+28,y+46);
        path(c,paper,3,x-28,y+46,x,y,x+28,y+46);
        oval(c,ink,x,y,10);
        oval(c,gold,x,y,6);
        poly(c,ink,x-39,y+44,x+39,y+44,x+20,y+66,x-20,y+66);
        poly(c,gold,x-32,y+47,x+32,y+47,x+18,y+60,x-18,y+60);
        starAt(c,x,y+30,paper,10);
      }
    } else if (id==='tiger') {
      // Trail blazes and overlapping summits mark the launch path.
      c.translate(-168,44);
      poly(c,ink,0,0,50,-72,72,-43,104,-101,173,0);
      poly(c,'#ff8415',11,-6,50,-61,73,-32,105,-89,162,-6);
      poly(c,paper,85,-54,105,-89,125,-59,109,-65,104,-57,99,-64);
      for (let j=0;j<3;j++) {
        const x = 25+32*j+(t*150)%19;
        path(c,ink,12,x,-21,x+12,-2,x,17);
        path(c,gold,6,x,-21,x+12,-2,x,17);
      }
    } else if (id==='bunny') {
      const r = (power ? 120 : 80)+51*ease(t/.29);
      for (let i=0;i<6;i++) {
        const a = i*PI/3+t*1.5;
        note(c,r*cos(a),r*.65*sin(a));
      }
    }
    c.restore();
  }
  function starAt(c,x,y,color,r) {
    c.save();
    c.translate(x,y);
    star(c,color,r,4,.29,0);
    c.restore();
  }
  // A low, segmented gauge keeps names, faces and danger markers free. The
  // arrow is in world orientation, so it also works when facing left.
  function powerGauge(c,f){
    const q=unit(f.charge||0),full=q>=.999,light=full?gold:hue(f);
    c.save();
    c.translate(f.x,f.y+13);
    c.scale(f.face,1);
    c.transform(1,0,-.22,1,0,0);
    poly(c,ink,-53,-8,37,-8,37,8,-53,8);
    for(let k=0;k<5;k++){
      const x=k*17-50,w=15*unit(q*5-k);
      c.fillStyle='#384470'; c.fillRect(x,-5,15,10);
      if(w>0){
        c.fillStyle=light; c.fillRect(x,-5,w,10);
        c.fillStyle=paper; c.fillRect(x,-5,w,3);
      }
    }
    c.translate(49,0);
    c.transform(1,0,.22,1,0,0);
    if(f.angle===-1)c.rotate(-PI/2);
    oval(c,ink,0,0,14);
    poly(c,full?gold:paper,-9,-3,0,-3,0,-9,10,0,0,9,0,3,-9,3);
    if(full)starAt(c,-2,-11,paper,7);
    c.restore();
  }
  function gather(c,f){
    const q=unit(f.charge||0),full=q>=.999;
    const time=reduced?.matches?0:f.actionTime,light=full?gold:accents[f.char.id]||paper;
    const tone=hue(f),r=55+32*q;
    c.save();
    c.translate(0,center-5);
    c.globalAlpha=.64+.31*q;
    const glow=c.createRadialGradient(0,-37,4,0,-37,r+30);
    glow.addColorStop(0,light); glow.addColorStop(1,tone+'00');
    c.fillStyle=glow; c.fillRect(-r-30,-r-67,2*r+60,2*r+54);
    oval(c,tone,0,0,r,13+5*q,6);
    oval(c,light,0,0,r,13+5*q,2.4);
    for(let n=0;n<9;n++){
      const u=(time*1.7+n*.618)%1;
      const x=(n%2?1:-1)*(40+40*(1-u)+sin(n*7)*11),y=-u*(54+82*q);
      const d=(2+3*q)*sin(PI*u);
      poly(c,n%3===1?paper:light,x-d,y,x+4,y-5*d,x+d,y,x,y+d);
    }
    if(full)for(const sign of [-1,1])starAt(c,sign*73,-54-6*cos(time*20),paper,12);
    c.restore();
  }
  // The outside edge reaches the hit volume on the first active frame.
  // Different strike paths track boots, gavel, and palm impacts respectively.
  function powerTrail(c,f){
    const t=f.actionTime,q=unit(f.charge||0),up=f.angle===-1;
    const fade=envelope(t,.052,.104,.159,.31);
    if(!fade)return;
    const i=f.char.i,kick=i===2||i===7;
    const light=accents[f.char.id]||paper,tone=hue(f);
    const extent=(up?151:145+17*q)*(.55+.45*ease((t-.05)/.063));
    const curve=up?-1:i===5||i===1?1:kick?-.84:i===4||i===6?.42:0;
    const thick=(10+11*q)*fade;
    c.save();
    c.globalAlpha=fade;
    c.translate(f.x,f.y-(up?49:[91,77,91,95,93,69,94,83,89][i]));
    c.scale(f.face,1);
    if(up)c.rotate(-1.19);
    const sweep=curve*(unit((t-.051)/.186)-.39);
    c.rotate(sweep);
    const gradient=c.createLinearGradient(36,0,extent,0);
    gradient.addColorStop(0,tone+'00');gradient.addColorStop(.63,tone);gradient.addColorStop(1,light);
    for(const side of [-1,1]){
      const dy=side*(19+12*q),tail=dy+curve*52;
      const wedge=(col,width,offset)=>{
        c.beginPath();
        c.moveTo(38+offset,tail);
        c.quadraticCurveTo(extent*.66,dy*1.18,extent-offset,side*6);
        c.quadraticCurveTo(extent*.72,dy*1.45+side*width,38+offset,tail);
        c.fillStyle=col; c.fill();
      };
      wedge(gradient,thick+8,0);
      wedge(paper,thick*.35,5);
    }
    c.translate(extent-9,0);
    c.rotate(-.24*curve);
    const radius=(30+q*27)*(.65+.35*fade);
    oval(c,tone,0,0,9+q*5,radius,5);
    oval(c,paper,0,0,8+q*5,radius,2.5);
    star(c,q>=.999?gold:light,15+q*12,4,.3,.18);
    star(c,paper,9+q*9,4,.3,.18);
    c.restore();
  }
  function fallingStreaks(c,f){
    const drop=smooth((f.actionTime-.079)/.097);
    c.save();
    c.translate(0,center-7);
    const r=39+24*drop;
    oval(c,hue(f),0,0,r,10,6);
    oval(c,paper,0,0,r,10,2);
    if(drop&&!reduced?.matches)for(let n=0;n<8;n++){
      const x=(n%2?1:-1)*(24+7*n),y=-(140+75*cos(f.actionTime*24+5*n))*drop;
      poly(c,n%3?hue(f):paper,x*.63,0,x-5,-38,x,y,x+5,-43);
    }
    c.restore();
  }
  function aura(c, f, t) {
    const color = hue(f), a = f.action, sec = f.actionTime;
    // Put the rising ribbon behind the striking arm and the fighter's face.
    if (a==='heavy') powerTrail(c,f);
    c.save();
    c.translate(f.x, f.y-center);
    if(f.thrownTime>0 && !f.grounded && Math.hypot(f.vx,f.vy)>175){
      c.save();
      c.rotate(Math.atan2(f.vy,f.vx));
      const streak=min(150,sec*Math.hypot(f.vx,f.vy));
      c.globalAlpha=.77*unit(f.thrownTime/.15);
      for(let i=-2;i<=2;i++){
        const y=i*15, tip=-30-streak*(.84+.14*cos(sec*28+i));
        poly(c,i%2?paper:color,tip,y-2,-6,y-5,7,y+5);
      }
      c.restore();
    }
    c.scale(f.face, 1);
    if(a==='charge')gather(c,f);
    if(a==='stomp'&&!f.pulse)fallingStreaks(c,f);
    if (a === 'special' && f.char.id === 'zhao') {
      B.tidalPalm(c,f);
    } else if (a === 'special' && f.char.kind === 'burst') {
      c.save();
      c.globalAlpha = .58*unit(f.lock/.15);
      star(c, color, 101 + 11*cos(31*sec), 14, .38, sec*2);
      star(c, paper, 80, 8, .45, -sec*2);
      c.restore();
    } else if (a === 'special' && f.char.kind === 'dash' && sec < .27) {
      for (let i = 0; i < 5; i++) {
        const y = (i-2)*17;
        const len = (113+29*cos(i*5+sec*28))*ease(sec/.11);
        poly(c,i%2 ? paper : color,-len,y*1.25,32,y-6,58,y,21,y+6);
      }
    } else if (a === 'special' && f.char.kind === 'slam' && f.vy > 800) {
      for (let i = -2; i <= 2; i++) {
        const x = i*20;
        poly(c,i%2 ? paper : color,x,-145+32*sin(sec*32+i),x-10,4,x,30,x+10,4);
      }
    }
    if (a === 'special') signature(c,f);
    if (f.invuln && a !== 'hit' && a !== 'down' && a !== 'dodge') {
      c.globalAlpha = .42+.21*cos(t*22);
      oval(c, paper, 0, 0, 83, 91, 3);
      oval(c, color, 0, 0, 87, 95, 3);
    }
    if (f.energy >= 100) {
      c.globalAlpha = .8;
      for (let i = 0; i < 7; i++) {
        const s = (i*.147+t*1.25)%1;
        const x = (i%2 ? -1 : 1)*(68+12*sin(i+4*t)), y = 74-s*158;
        poly(c, gold, x-4,y,x+1,y-14,x+5,y,x,y+6);
      }
    }
    c.restore();
  }
  function tearAnchors(f,p,live) {
    if (live) {
      const eyes=B.bossEyes?.(f);
      if (eyes?.points?.length===2) return eyes;
      // Support older renderers which only report a midpoint.
      const x=eyes?.x ?? f.x+f.face*5, y=eyes?.y ?? f.y-155;
      return {points:[{x:x-6.75*f.face,y},{x:x+6.75*f.face,y}]};
    }
    // Pupil centres on the baked 400 px ultimate. Apply the same foot or
    // hip pivot as paint(), including a left-facing or airborne fighter.
    const co=cos(p.tilt), sn=sin(p.tilt);
    const eye=(u,v)=>{
      const dx=(u-200)/bossDensity-p.heel, dy=(v-388)/bossDensity+p.hip;
      return {x:p.x+p.face*(p.heel+dx*co-dy*sn), y:p.y-p.hip+dx*sn+dy*co};
    };
    return {points:[eye(184.27,75.13),eye(211.07,74.74)]};
  }
  function tears(c,f,p,live) {
    const t=f.actionTime, flow=envelope(t,.05,.246,1,1.26);
    if (flow<=0) return;
    const {points:[left,right],wipe=0}=tearAnchors(f,p,live);
    // The painted tears sit at different distances from the pupils on the
    // three-quarter portrait. Express each offset in projected eye spans.
    const dx=right.x-left.x, dy=right.y-left.y;
    const root=1-smooth((wipe-.05)/.68);
    c.save();
    c.lineCap='round';
    c.globalAlpha*=flow*(1-.68*wipe);
    for(const side of [-1,1]){
      c.save();
      const eye=side<0?left:right, outward=side<0?-.13:.25, down=.13*f.face;
      c.translate(eye.x+dx*outward-dy*down,eye.y+dy*outward+dx*down);
      c.scale(side*f.face,1);
      const n=(114+9*sin(19*t+side))*flow, b=78*flow;
      const edge=(u,q)=>{
        const w=.46+.94*smooth(6*u)+u*(3.9+1.7*sin(u*16-t*24+side));
        const px=u*b*(1-.9*Math.exp(-78*u*u)) + flow*u*3*sin(u*9-t*15+side);
        return [px+q*w,n*(.415*u+.585*u*u)+flow*3*sin(2*PI*u)-q*w*.41];
      };
      // Fade the stream under the wiping hands, keeping the released spray.
      const river=c.createLinearGradient(0,0,b,n);
      river.addColorStop(0,'rgba(194,255,255,'+.47*root+')');
      river.addColorStop(.09,'rgba(96,235,255,'+.78*root+')');
      river.addColorStop(.24,'#17e3ffed');
      river.addColorStop(.76,'#078dffde');
      river.addColorStop(1,'#2ee8ffa4');
      const rim=c.createLinearGradient(0,0,b,n);
      rim.addColorStop(0,'rgba(225,255,255,'+.55*root+')');
      rim.addColorStop(.11,'rgba(210,255,255,'+.83*root+')');
      rim.addColorStop(.25,'#c2ffffd9');
      c.beginPath();
      for(let k=0;k<=24;k++) c.lineTo(...edge(k/24,1));
      c.quadraticCurveTo(b+3,n+12,...edge(1,-1));
      for(let k=24;k>=0;k--) c.lineTo(...edge(k/24,-1));
      c.fillStyle=river;
      c.fill();
      c.strokeStyle=rim;
      c.lineWidth=.9;
      c.stroke();
      for(let j=0;j<4;j++) {
        const head=(j/4+t*2.46)%1;
        const line=sin(j*7+side)*.47;
        path(c,rim,.8+j*.25,...edge(head,line),...edge(min(1,head+.078),line));
      }
      for(let i=0;i<3;i++) {
        const u=(i/3+t*3.7)%1;
        B.tearDrop(c,b+2+21*u,n+45*u,4.6*(1-u),-.26);
      }
      if(!reduced?.matches && flow>.62){
        // When the stream breaks, only its far end carries the sparkle.
        const u=(t*2.1+.23*side+1)%1;
        const [x,y]=edge(.51+.46*u,.91);
        starAt(c,x,y,paper,6.5*sin(PI*u));
      }
      c.restore();
    }
    c.restore();
  }
  function actor(c, f, p, render) {
    const a = f.action, sec = f.actionTime;
    const opacity=a==='dodge'&&!f.counterTime ? .9 : 1;
    if (render) render(c, f, opacity);
    else paint(c, p, opacity);
    if (a==='ult' && f.char.id==='zhao') tears(c,f,p,!!render);
    if (a==='charge') powerGauge(c,f);
    const dash = a === 'special' && f.char.kind === 'dash';
    if (!dash && (a !== 'attack'|| f.char.id!=='zhao')) return;
    const s = unit((sec-(dash ? 0 : .038))/(dash ? .3 : .185));
    if (s === 0 || s === 1) return;
    const heavy = dash || f.combo===3;
    c.save();
    const i=f.char.i;
    const reach=heavy ? [96,72,110,92,87,76,122,87,111][i] :
      f.combo===2 ? [73,98,36,76,92,101,72,96,90][i] : [101,105,116,90,98,98,71,116,104][i];
    c.translate(f.x,f.y-(dash?88:reach));
    c.scale(f.face, f.combo===2 && !dash ? -1 : 1);
    c.globalAlpha = sin(s*PI)**.6;
    if (f.char.id==='zhao') {
      B.tidalStrike(c,s,f.combo);
    } else {
      c.rotate((s-.42)*1.1-.2);
      slash(c, ink, 116, 23);
      slash(c, gold, 113, 21);
      slash(c, paper, 108, 12);
    }
    c.restore();
  }
  B.drawFighter = (c, f, t = 0) => {
    if (!active(f)) return;
    aura(c,f,t);
    actor(c,f,pose(f,t));
  };

  function projectile(c, s, owner, time) {
    const r = s.r, age = 1-(s.life ?? 0), speed = Math.hypot(s.vx,s.vy);
    // Grow the wake from the muzzle. Never draw it through the shooter.
    const rise = owner.char.id==='tim' ? 64 : 39;
    const offset = t => -rise*(1-smooth(t/.15));
    const trail = max(0,min(speed*age-12,r*5));
    const dy = offset(age-trail/speed)-offset(age);
    c.save();
    c.translate(s.x, s.y+offset(age));
    c.rotate(Math.atan2(s.vy,s.vx));
    if (trail > r) {
      const y = s.vx<0 ? -dy : dy;
      poly(c, hue(owner), -trail,y,0,-r*.86,0,r*.78);
      poly(c, paper, -trail*.8,y*.8,0,-r*.55,0,r*.47);
    }
    if (owner.char.id === 'tomato') {
      c.rotate(time*13);
      oval(c, ink, 0, 0, r+2);
      oval(c, '#ff343c', 0, 0, r-1);
      oval(c, paper, 5, -3, 3, 5);
      poly(c, '#84fc21', -16,-10, -4,-15, -6,-23, 1,-17, 13,-19, 6,-12, 11,-6, -1,-12, -8,-7);
    } else {
      oval(c, ink, 0, 0, r*1.05, r);
      oval(c, '#27edff', 0, 0, r, r*.92);
      oval(c, paper, 0, 0, r*.81, r*.68);
      oval(c, '#29dbff', 0, 0, r*(.8+.15*cos(time*40)), r*1.29, 3);
      star(c, paper, 40, 4, .17, 0);
    }
    c.restore();
  }

  function text(c, value, color, size) {
    c.font = 'italic 1000 '+size+'px Impact, "Arial Black", "Microsoft YaHei", sans-serif';
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.lineWidth = max(6, size*.19);
    c.strokeStyle = ink;
    c.strokeText(value, 0, 0);
    c.fillStyle = color;
    c.fillText(value, 0, 0);
  }
  function effect(c, e, training=false) {
    const s = unit(e.age/e.life), q = ease(s), color = e.color;
    c.save();
    c.translate(e.x+e.vx*e.age, e.y+e.vy*e.age+e.gravity*e.age*e.age/2);
    c.globalAlpha = 1-unit((s-.55)/.45);
    switch (e.type) {
      case 'quake': {
        // Centred at the exact contact point, even if recoil moves the caster.
        const r=e.size*(.39+.61*ease(s/.62));
        const h=(1-s)*(24+31*sin(PI*unit(s/.66)));
        c.globalAlpha*=1-s;
        for(const sign of [-1,1]){
          c.save();c.scale(sign,1);
          poly(c,color,26,2,r*.51,-h*.46,r*.47,-h*.11,r*.77,-h,r*.67,-h*.17,r*1.12,-h*.52,r,2);
          poly(c,paper,42,1,r*.67,-h*.55,r*.6,-h*.09,r,-h*.23,r*.86,2);
          c.restore();
        }
        break;
      }
      case 'ring': {
        const r = 4+e.size*q;
        const y = r*e.aspect;
        c.globalAlpha *= 1-s;
        oval(c, color, 0, 0, r, y, 2+14*(1-s));
        oval(c, paper, 0, 0, r*.95, y*.95, 1+6*(1-s));
        break;
      }
      case 'spark': {
        c.rotate(Math.atan2(e.vy+e.gravity*e.age,e.vx));
        const len = e.size*(1-s);
        poly(c, color, -len,0, 0,-4, 6,0, 0,4);
        break;
      }
      case 'spray': {
        const radius=e.size*(1-.73*s);
        c.rotate(Math.atan2(e.vy+e.gravity*e.age,e.vx));
        oval(c,'#066ade',0,0,radius*1.9,radius);
        oval(c,'#60f4ff',0,-radius*.14,radius*1.71,radius*.8);
        oval(c,paper,radius*.37,-radius*.32,radius*.8,radius*.31);
        break;
      }
      case 'dust':
        c.globalAlpha *= .77*(1-s);
        oval(c, paper, 0, 0, e.size*(.5+q), e.size*(.6+q)*.8);
        break;
      case 'flash': {
        const r = e.size*(1-s*.8);
        if (e.heightScale) c.scale(1,e.heightScale);
        star(c, ink, r*1.05, 9, .36, .23);
        star(c, e.accent ? color : '#ff5b21', r, 9, .38, .23);
        star(c, e.accent || gold, r*.78, 8, .33, .12);
        star(c, paper, r*.58, 6, .39, -.02);
        break;
      }
      case 'score': {
        // Keep the rising readout below the training telemetry and away
        // from the chain counter at the other edge of the close-up.
        const v=c.getTransform()
        if(training && e.target!=null && (v.e>1120||v.e<403) && v.f<342){
          c.translate(0,min(135,342-v.f)/v.a)
        }
        c.rotate(-.12);
        text(c, e.value, color, e.size*(1+.27*sin(PI*unit(s*3)))*min(1,1.94/v.a));
        break;
      }
      case 'ko':
        c.rotate(e.rotation);
        c.globalAlpha *= 1-s;
        poly(c, color, 25,-55, 25,70, -390*q,32, -165*q,16, -460*q,-20);
        poly(c, paper, 25,-22, 25,34, -330*q,0);
        break;
    }
    c.restore();
  }
  B.createFX = function () {
    const impacts = B.createImpact();
    const counters = B.createCounterFX?.();
    const effects = [], ghosts = [], trace = [], poses = [];
    const add = (type,x,y,life,color,size,props) => {
      effects.push({type,x,y,life,color,size,age:0,vx:0,vy:0,gravity:0,...props});
    };
    function sparks(x,y,n,color,force) {
      for (let i = 0; i < n; ++i) {
        const a = 2.4*i+force, speed = force*(.38+.62*(i%5)/4);
        add('spark', x,y,.24+(i%5)*.045, [paper,color,gold][i%3], 17+i%6*6,
          { vx:speed*cos(a), vy:speed*sin(a)-115, gravity:870 });
      }
    }
    function dust(x,y,n,dir) {
      for (let i = 0; i < n; ++i) {
        const sign = dir || (i%2 ? 1 : -1);
        add('dust', x+sign*15,y-7,.18+.034*(i%4),paper,9+i%4*2,
          {vx:sign*(120+i*29),vy:-45-i%3*35});
      }
    }
    function spray(x,y,n,force) {
      for(let i=0;i<n;i++){
        const a=2.4*i+.41, v=force*(.45+.13*(i%5));
        add('spray',x,y,.26+.045*(i%5),'#62eaff',2.4+i%4,
          {vx:v*cos(a),vy:v*sin(a)*.7-155,gravity:1050});
      }
    }
    // Trigger once per release, at world coordinates. Repeated contacts
    // within a single wave share the same residual rather than stacking.
    function echo(f,x,y,dir,big=false){
      if(reduced?.matches || !accents[f.char.id])return;
      const id=f.char.id;
      if(effects.some(e=>e.type==='echo' && e.owner===f.index && e.age<.2 && e.big===big))return;
      const ground=['bao','luo','zhao'].includes(id);
      add('echo',x,y-(ground?4:83),big?.49:.39,hue(f),big?1.12:.87,
        {owner:f.index,id,dir,big});
    }
    function push(events, game) {
      impacts.push(events,game);
      counters?.push(events,game);
      for (const e of events) {
        const f = game.fighters[e.index];
        if (!f) continue;
        const {x,y} = e, color = hue(f);
        if (e.type === 'hit') {
          const finish=e.style==='ultimate', activeSkill=f.action==='special'||e.style==='shot';
          if(finish || (e.strong && activeSkill))echo(f,x,y+50,e.dir,finish);
          // Stay outside the launch trajectory. Place the number on the
          // opposite side near a boundary, then let it travel with the hit.
          const target=game.fighters[e.target];
          const carry=e.strong ? min(630,abs(target?.vx||0)) : 110;
          const gap=e.strong ? 133 : 103;
          const edge=x+e.dir*(gap+carry*.31);
          const side=(edge<78 || edge>1522)?-e.dir:e.dir;
          const travel=side===e.dir?carry:72;
          // The following pulse would otherwise launch a fighter straight
          // through the fading number from the previous pulse.
          for(const old of effects)if(old.type==='score' && old.target===e.target)
            old.life=min(old.life,old.age+.065);
          // Counter damage already appears in the cyan call-out or the
          // theatre's hit tally. Keep the tight exchange clear.
          if(e.style!=='counter')add('score', x+side*gap,y-49,.57,e.strong ? gold : paper,e.strong ? 46 : 34,
            {target:e.target,vx:side*(reduced?.matches?0:travel),vy:-370,gravity:760,value:e.damage+'%'});
        } else if (e.type==='stompLand') {
          add('ring',x,y,.30,color,e.radius,{aspect:.17});
          add('quake',x,y,.36,color,e.radius);
          if(!reduced?.matches){
            if(f.char.id==='zhao')spray(x,y-17,15,595);
            else sparks(x,y-18,13,color,560);
            dust(x,y,8,0);
          }
        } else if(e.type==='heavy' && !reduced?.matches) {
          if(f.grounded)dust(x,y,4+Math.round(e.charge*5),-f.face);
          if(e.charge>=.999)add('ring',x,y-7,.24,gold,119,{aspect:.23});
        } else if (e.type === 'pickup' || e.type === 'toss') {
          const tint=B.itemTypes[e.item].tint;
          add('ring',x,y,.23,tint,50,{aspect:e.type==='pickup' ? .48 : 1});
          sparks(x,y,5,tint,255);
        } else if (e.type === 'itemHit') {
          const tint=B.itemTypes[e.item].tint, bomb=e.item==='bomb';
          add('ring',x,y,bomb ? .39 : .24,tint,bomb?165:70,{aspect:1});
          if(bomb)add('flash',x,y,.26,tint,117);
          sparks(x,y,bomb?28:e.item==='soda'?20:9,tint,bomb?830:500);
        } else if (e.type === 'catch' || e.type === 'escape' || e.type === 'throw') {
          const slip=e.type==='escape', size=e.type==='catch'?46:84;
          add('ring',x,y,.25,slip?'#72ffdb':color,size,{aspect:.74});
          if(f.char.id==='zhao' && !slip) spray(x,y,14,size*6);
          else sparks(x,y,e.clash?12:6,slip?'#72ffdb':color,size*5);
          if(f.grounded) dust(f.x,f.y,5,-f.face);
        } else if (e.type === 'jump' || e.type === 'dodge') {
          if (e.type === 'jump') add('ring', x,y,.25,color,70,{aspect:.21});
          dust(x,y,5,e.type === 'dodge' ? -f.face : 0);
        } else if (e.type === 'spawn') {
          add('ring', x,y-center,.5,color,120,{aspect:1});
          sparks(x,y-center,14,color,450);
        } else if (e.type === 'ko') {
          const rotation = f.y>980 ? PI/2 : f.y< -130 ? -PI/2 : f.x<0 ? PI : 0;
          add('ko',x,y,.55,color,0,{rotation});
          add('flash',x,y,.31,color,165);
          sparks(x,y,25,color,1010);
          add('score',max(100,min(1500,x)),max(171,min(730,y)),.72,gold,82,
            {value:'KO!',vy:-86});
        }
      }
    }

    // Read the engine's hit-confirm pulse instead of estimating it from wall time.
    function sample(f, p, now) {
      const prev = trace[f.index] || (trace[f.index]={ghost:0,dust:0});
      const color = hue(f), a = f.action, k = f.char.kind, x = f.x, y = f.y;
      if(a==='special' && k==='dash' && prev.action!==a)echo(f,x,y,f.face);
      if (f.pulse && (prev.action !== a || prev.pulse !== f.pulse)) {
        if(a==='special' && k!=='projectile' && k!=='dash')echo(f,x,y,f.face);
        if (f.char.id==='zhao' && (a==='ult' || a==='special')) {
          const big=a==='ult';
          spray(x,y-27,big?21:12,big?860:590);
          add('ring',x,y-8,.35,'#80f8ff',big?f.char.finisher.radii[min(2,f.pulse-1)]:246,{aspect:.18});
        } else if (a === 'ult') {
          sparks(x,y-center,18,color,1120);
        } else if (a === 'special' && k === 'slam') {
          const radius = f.char.id === 'bao' ? 164 : 197;
          add('ring',x,y,.35,color,radius,{aspect:.28});
          dust(x,y,10,0);
          sparks(x,y,24,color,770);
        } else if (a === 'special' && k === 'burst') {
          add('ring',x,y-center,.35,color,f.char.id === 'he' ? 201 : 225,{aspect:1});
          sparks(x,y-center,14,color,770);
        } else if (a === 'special' && k === 'projectile') {
          add('ring',x+f.face*56,y-(f.char.id==='tim'?114:89),.17,color,45,{aspect:1});
        }
      }
      if (f.grounded && prev.air) {
        prev.landed = now;
        dust(x,y,a==='hit'?8:4,0);
      }
      if (a === 'run' && now-prev.dust >= .21) {
        dust(x-f.face*15,y,2,-f.face);
        prev.dust = now;
      }
      if ((a === 'dodge' || a==='escape' || f.thrownTime>0 || (a === 'hit' && abs(f.vx)>565) ||
          (a === 'special' && (k === 'dash' || (k === 'slam' && f.vy>0)))) && now-prev.ghost >= .032) {
        ghosts.push({ p, age:0 });
        prev.ghost = now;
      }
      prev.action = a;
      prev.pulse = f.pulse;
      prev.air = !f.grounded;
    }

    function draw(c, game, dt = 0, live = true) {
      const now = game.elapsed;
      const render = live && B.renderActors?.(game);
      B.ultimateFX?.(c,game,false);
      for (const f of game.fighters) {
        if (!active(f)) { trace[f.index] = null; continue; }
        const prev = trace[f.index];
        const contact = !f.grounded || prev?.air ? 0 : now-(prev?.landed ?? now);
        const p = poses[f.index] = pose(f,now,contact);
        shadow(c,f,game.stage,p);
      }
      B.drawSupplies(c,game);
      impacts.behind(c,game,dt,!!render);
      counters?.draw(c,game,render);
      for (const f of game.fighters) if(active(f)&&f.branch) B.drawChainTrail(c,f);
      for (let i = ghosts.length-1; i >= 0; i--) {
        const ghost = ghosts[i];
        ghost.age += dt;
        if (ghost.age >= .16) ghosts.splice(i,1);
        else if(!render) paint(c,ghost.p,.29*(1-ghost.age/.16));
      }
      // Keep every fighter in front of all charge effects, even in a four-way
      // melee. In an exact tie, prioritize the local player's silhouette.
      for (const e of effects) if(e.type==='echo') B.skillEcho?.(c,e);
      for (const f of game.fighters) if (active(f)) aura(c,f,now);
      const order = game.fighters.slice().sort((a,b) => a.y-b.y || b.index-a.index);
      for (const f of order) {
        if (!active(f)) continue;
        const p = poses[f.index];
        sample(f,p,now);
        actor(c,f,p,render);
        B.drawGrip(c,f,!!render);
      }
      B.ultimateFX?.(c,game,true);
      B.drawFlight(c,game);
      for (const s of game.shots) projectile(c,s,game.fighters[s.owner],now);
      let count = 0;
      for (const e of effects) {
        e.age += dt;
        if (e.age < e.life) effects[count++] = e;
      }
      effects.length = count;
      for (const e of effects) if (e.type !== 'score' && e.type !== 'echo') effect(c,e);
      impacts.front(c,game);
      for (const e of effects) if (e.type === 'score') effect(c,e,game.training);
    }
    return { push, draw };
  };
})();
