import * as THREE from 'three';
import { COTTAGES, ISLAND_SCALE } from './config';
import { ink, landHeight, ocean } from './island-art';

export const WEATHER_OPTIONS = [
  { id: 'clear', label: '晴天' },
  { id: 'cloudy', label: '多云' },
  { id: 'rain', label: '下雨' },
  { id: 'wind', label: '起风' },
] as const;
export type Weather = typeof WEATHER_OPTIONS[number]['id'];

const palette = {
  clear: { sky: '#a6def0', sea: '#4eaedd', sun: '#fff0d0', light: 2.35, fill: 1.22, clouds: 3, wind: 2.2 },
  cloudy: { sky: '#a9c0d3', sea: '#609bc1', sun: '#e3ebff', light: 0.85, fill: 1.8, clouds: 7, wind: 2.4 },
  rain: { sky: '#859aaf', sea: '#467b9b', sun: '#c5d9f1', light: 0.62, fill: 1.45, clouds: 7, wind: 3.7 },
  wind: { sky: '#95cfe9', sea: '#51a8d5', sun: '#fff2d9', light: 1.8, fill: 1.6, clouds: 5, wind: 11 },
} satisfies Record<Weather, object>;

function piece(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation,
  x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(geometry, ink(color));
  mesh.castShadow=true;mesh.receiveShadow=true;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function box(parent: THREE.Object3D, size: [number, number, number], color: string, x: number, y: number, z: number) {
  return piece(parent, new THREE.BoxGeometry(...size), color, x, y, z);
}

function round(parent: THREE.Object3D, top: number, bottom: number, height: number, color: string,
  x: number, y: number, z: number, sides = 32) {
  return piece(parent, new THREE.CylinderGeometry(top, bottom, height, sides), color, x, y, z);
}

export function dressIsland(root: THREE.Group) {
  const at = (x: number, z: number) => {
    const group = new THREE.Group();
    group.position.set(x, landHeight(x,z) - 0.18, z);
    root.add(group);
    return group;
  };
  const tower = at(45, -31);
  round(tower, 3.1, 3.6, 0.8, '#5d7b81', 0, 0.4, 0);
  const stripes = ['#fff2d7', '#ef8751', '#fff2d7', '#ef8751', '#fff2d7'];
  stripes.forEach((color, index) => {
    round(tower, 2.8 - index * 0.24, 3.04 - index * 0.24, 2.2, color, 0, 1.65 + index * 2.2, 0);
  });
  round(tower, 2.75, 2.65, 0.55, '#fff2d7', 0, 11.7, 0);
  round(tower, 1.66, 1.66, 1.8, '#467e9a', 0, 12.8, 0, 8);
  round(tower, 0.18, 2.65, 2.5, '#e57045', 0, 14.85, 0);
  box(tower, [0.8, 1.4, 0.2], '#445f6b', 0, 5.9, 2.66);
  box(tower, [1.1, 1.9, 0.3], '#775449', 0, 1.55, 2.99);

  for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    round(tower,.064,.064,.98,'#415863',2.52*Math.cos(a),12.3,2.52*Math.sin(a),6);
  }
  const rim=piece(tower,new THREE.TorusGeometry(2.52,.08,8,64),'#46565f',0,12.8,0);
  rim.rotation.x=Math.PI/2;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    round(tower,.065,.065,1.8,'#424f5a',1.68*Math.cos(a),12.9,1.68*Math.sin(a),6);
  }
  const mill = at(-19, -33);
  mill.rotation.y = -0.34;
  round(mill, 2.1, 3.4, 7.7, '#f7dfa9', 0, 3.85, 0, 8);
  round(mill, 0.15, 2.95, 3.3, '#ac5b41', 0, 8.95, 0, 8);
  const sails = new THREE.Group();
  sails.position.set(0, 7.1, 2.65);
  mill.add(sails);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = i * Math.PI / 2;
    sails.add(arm);
    box(arm, [0.31, 8.2, 0.31], '#775447', 0, 3.9, 0);
    box(arm, [1.6, 4.7, 0.19], '#fff5d9', 0.92, 5.34, 0);
    for (const y of [3.4, 5, 6.6]) box(arm, [1.67, 0.12, 0.24], '#bb9271', 0.92, y, 0);
  }
  const hub = round(sails, 0.72, 0.72, 0.6, '#dc8959', 0, 0, 0.22, 8);
  hub.rotation.x = Math.PI / 2;

  for (const [x, z, angle, size] of COTTAGES) {
    const cottage = at(x, z);
    cottage.rotation.y = angle;
    cottage.scale.setScalar(size);
    box(cottage, [6.5, 3.8, 5], '#ffe3a2', 0, 1.98, 0);
    const roof = round(cottage, 3.95, 3.95, 5.8, '#db6c42', 0, 5.1, 0, 3);
    roof.rotation.x = -Math.PI / 2;
    roof.scale.z = 0.66;
    for(const side of [-1,1]){
      for(let r=0;r<7;r++){
        const x=side*(r+.5)*.51;
        const y=7.62-Math.abs(x)*1.13;
        const strip=box(cottage,[.62,.13,5.95],r%2?'#ca633f':'#e18b57',x,y,0);
        strip.rotation.z=-side*.84;
      }
    }
    for(const x of [-3.13,-.65,3.13])box(cottage,[.17,3.72,.14],'#956448',x,2,2.54);
    box(cottage,[6.62,.23,.19],'#835841',0,3.78,2.55);
    box(cottage, [0.72, 2.6, 0.7], '#b2694d', 1.85, 5.35, -0.85);
    box(cottage, [1, 2.25, 0.22], '#82584b', -1.45, 1.13, 2.54);
    for (const px of [0.25, 2.05]) {
      box(cottage, [1.1, 1.12, 0.23], '#fff0ce', px, 2.34, 2.55);
      box(cottage, [0.8, 0.82, 0.24], '#57a3be', px, 2.34, 2.64);
    }
  }

  const trees = [[-53,-31],[-39,-38],[-23,-37],[1,-42],[12,-39],[26,-34],
    [47,-37],[56,-23],[65,-10],[61,9],[52,28],[41,38],[19,39],[9,29],[-16,30],[-27,32],
    [-34,24],[-47,22],[-28,2],[-35,-13],[-26,-7],[17,-5],[23,5],[30,19],[9,3],[0,3],[-5,-4],[-8,-10]];
  trees.forEach(([x, z], i) => {
    const tree = at(x, z);
    tree.scale.setScalar(0.73 + (i * 17 % 9) * 0.063);
    tree.rotation.y = i * 2.4;
    round(tree, 0.25, 0.42, 3.7, '#9a674b', 0, 1.85, 0, 6);
    if (i % 3 === 0) {
      for (let tier = 0; tier < 3; tier++) {
        round(tree, 0.04, 2.1 - tier * 0.42, 2.75, ['#4d9368', '#61aa70', '#7bbc72'][tier],
          0, 3 + tier * 1.04, 0, 6);
      }
    } else {
      const colors = i % 3 === 1 ? ['#edabb7', '#ffd1d4'] : ['#eaa750', '#ffcc76'];
      const crown = piece(tree, new THREE.IcosahedronGeometry(2.4, 2), colors[0], 0, 4.35, 0);
      crown.scale.set(1, 1.13, 0.94);
      piece(tree, new THREE.IcosahedronGeometry(1.44, 2), colors[1], 1, 5.25, 0.34);
      for(let k=0;k<7;k++){
        const a=k*2.4+i;
        const branch=round(tree,.09,.17,1.8,'#885e49',Math.cos(a)*.52,3.1,Math.sin(a)*.52,8);
        branch.rotation.z=-.55*Math.cos(a);branch.rotation.x=.55*Math.sin(a);
        const tuft=piece(tree,new THREE.IcosahedronGeometry(1.06+.19*Math.cos(k),2),
          colors[k%2],1.48*Math.cos(a),4.2+.63*Math.sin(k*1.5),1.28*Math.sin(a));
        tuft.scale.set(1.15,.81,1);
      }
    }
  });
  return sails;
}

export function createWeatherScene(scene: THREE.Scene) {
  const world = new THREE.Group();
  world.scale.setScalar(ISLAND_SCALE);scene.add(world);
  const background = new THREE.Color();
  const sea=ocean();
  const seaMaterial=sea.material;
  world.add(sea);
  // Distant headlands give the horizon distinct depth planes in every orbit direction.
  const ridges:THREE.Mesh[]=[];
  for(let band=0;band<2;band++){
    const radius=band===0?300:214;
    const vertices:number[]=[], indices:number[]=[];
    for(let i=0;i<=512;i++){
      const a=i/512*Math.PI*2, x=Math.cos(a)*radius, z=Math.sin(a)*radius;
      const peak=Math.max(0,Math.sin(3*a+.8+band)*.5+.5);
      const y=1+peak*(band===0?22:12)*(1+.34*Math.cos(8*a+band)+.22*Math.cos(17*a)+.1*Math.sin(51*a));
      vertices.push(x,-3,z,x,y,z);
      const n=i*2;if(i)indices.push(n-2,n-1,n,n-1,n+1,n);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);
    const ridge=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:band===0?'#accfd3':'#88b4bc',side:THREE.DoubleSide,fog:false}));
    world.add(ridge);ridges.push(ridge);
  }
  const fill = new THREE.HemisphereLight('#edfbff', '#c9ab81');
  const sun = new THREE.DirectionalLight();
  sun.position.set(-38, 65, 36);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-136,right:136,top:122,bottom:-122,near:1,far:335});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.095;sun.shadow.bias=-.00025;
  world.add(fill, sun);

  const cloudMaterial = ink('#fff9eb');
  const cloudGeometry = new THREE.IcosahedronGeometry(1, 3);
  const clouds = [
    [-37, 32, -18, 0.75], [7, 35, -53, 0.93], [52, 33, -38, 1.08],
    [40, 48, -38, 1.16], [-39, 43, -41, 1], [-26, 40, 11, 0.8], [57, 35, 16, 0.81],
  ].map(([x, y, z, size]) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.scale.setScalar(size);
    for (const [dx, dy, dz, sx, sy, sz] of [[0, 0, 0, 8, 2.3, 3.6], [-3.6, 1, 0, 4.6, 3.1, 3.5], [1, 2, 0, 5.1, 4, 3.8], [5.4, 0.5, -0.2, 4.1, 2.5, 3]]) {
      const cloud = new THREE.Mesh(cloudGeometry, cloudMaterial);
      cloud.position.set(dx, dy, dz);
      cloud.scale.set(sx, sy, sz);
      group.add(cloud);
    }
    world.add(group);
    return { group, x };
  });

  const count = 680;
  const rainPositions = new Float32Array(count * 6);
  const rainAttribute = new THREE.BufferAttribute(rainPositions, 3).setUsage(THREE.DynamicDrawUsage);
  const rainGeometry = new THREE.BufferGeometry().setAttribute('position', rainAttribute);
  const rainMaterial = new THREE.LineBasicMaterial({ color: '#e0f5ff', transparent: true, opacity: 0.58, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeometry, rainMaterial);
  rain.frustumCulled = false;
  world.add(rain);
  const drops = Array.from({ length: count }, (_, i) => ({
    x: (i * 73 % 677) / 677 * 124 - 62,
    y: (i * 127 % 673) / 673 * 49,
    z: (i * 163 % 661) / 661 * 112 - 52,
  }));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let weather: Weather = 'clear';
  let elapsed = 0;
  let previousTime: number | undefined;

  function setWeather(mode: Weather) {
    weather = mode;
    const current = palette[mode];
    scene.background = background.set(current.sky);
    seaMaterial.uniforms.deep.value.set(current.sea);
    seaMaterial.uniforms.sky.value.set(current.sky);
    seaMaterial.uniforms.wind.value=mode==='wind'?1.8:mode==='rain'?1.2:.68;
    sun.color.set(current.sun);
    sun.intensity = current.light;
    fill.intensity = current.fill;
    cloudMaterial.color.set(mode === 'rain' ? '#a0b1c2' : mode === 'cloudy' ? '#e1eaf0' : '#fff9eb');
    clouds.forEach(({ group }, i) => { group.visible = i < current.clouds; });
    rain.visible = mode === 'rain';
  }

  setWeather('clear');
  return {
    setWeather,
    animate(time: number, sails?: THREE.Group) {
      const delta = previousTime === undefined ? 0 : Math.min(time - previousTime, 0.05);
      previousTime = time;
      if (!reducedMotion.matches) elapsed += delta;
      seaMaterial.uniforms.time.value=elapsed;
      const speed = palette[weather].wind;
      if (sails) {
        if (reducedMotion.matches) sails.rotation.z = 0.47;
        else sails.rotation.z -= delta * speed * 0.13;
      }
      clouds.forEach(({ group, x }, i) => {
        group.position.x = x + Math.sin(elapsed * speed * 0.054 + i * 1.9) * (weather === 'wind' ? 9 : 4);
      });
      if (!rain.visible) return;
      drops.forEach((drop, i) => {
        const y = THREE.MathUtils.euclideanModulo(drop.y - elapsed * 30, 49);
        const x = drop.x - y * 0.18;
        rainPositions.set([x, y, drop.z, x - 0.35, y + 1.95, drop.z + 0.09], i * 6);
      });
      rainAttribute.needsUpdate = true;
    },
    dispose() {
      world.removeFromParent();
      sea.geometry.dispose();
      seaMaterial.dispose();
      ridges.forEach(ridge=>{ridge.geometry.dispose();(ridge.material as THREE.Material).dispose()});
      rainGeometry.dispose();
      rainMaterial.dispose();
      cloudGeometry.dispose();
      cloudMaterial.dispose();
    },
  };
}
