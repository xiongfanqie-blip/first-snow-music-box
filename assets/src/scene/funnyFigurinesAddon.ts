import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type FigurineMode = 'couple' | 'dragon' | 'penguin' | 'frog' | 'cat' | 'panda' | 'custom';

interface AnimatedChar {
  root: THREE.Group;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  tail?: THREE.Object3D;
  head?: THREE.Object3D;
  propeller?: THREE.Object3D;
  phase: number;
  baseY: number;
}

/**
 * Playful 3D Comedy Figurines Addon for 初雪八音盒:
 * - 'dragon': Two chubby bouncy butter-yellow 3D Chibi Milk-Dragons (小奶龙) with Santa hat,
 *   rosy cheeks, stubby flapping wings, wagging tail & squishy-hop animation!
 * - 'penguin': Roly-poly waddling Chubby Penguin + Propeller-Beanie Rubber Ducky duo!
 */
export class SnowGlobeFunnyFigurines {
  public readonly group = new THREE.Group();
  private dragonGroup = new THREE.Group();
  private penguinGroup = new THREE.Group();
  private frogGroup = new THREE.Group();
  private catGroup = new THREE.Group();
  private pandaGroup = new THREE.Group();
  private customGroup = new THREE.Group();
  private dragonChars: AnimatedChar[] = [];
  private penguinChars: AnimatedChar[] = [];
  private frogChars: AnimatedChar[] = [];
  private catChars: AnimatedChar[] = [];
  private pandaChars: AnimatedChar[] = [];
  private customModelRoot: THREE.Object3D | null = null;
  private customTex: THREE.Texture | null = null;
  private mode: FigurineMode = 'couple';
  private disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    this.group.name = 'FunnyFigurinesGroup';
    this.group.position.set(0.02, 0.13, 0.46);
    this.group.rotation.y = 0.06;

    this.buildMilkDragonDuo();
    this.buildPenguinDuckDuo();
    this.buildSunglassesFrog();
    this.buildGrumpyOrangeCat();
    this.buildChubbyPanda();

    this.dragonGroup.visible = false;
    this.penguinGroup.visible = false;
    this.frogGroup.visible = false;
    this.catGroup.visible = false;
    this.pandaGroup.visible = false;
    this.customGroup.visible = false;
    this.group.add(
      this.dragonGroup,
      this.penguinGroup,
      this.frogGroup,
      this.catGroup,
      this.pandaGroup,
      this.customGroup
    );
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private makeChibiDragon(opts: {
    scale: number;
    hatType: 'santa' | 'bow';
    x: number;
    z: number;
    rotY: number;
    phase: number;
  }): AnimatedChar {
    const root = new THREE.Group();
    root.position.set(opts.x, 0, opts.z);
    root.rotation.y = opts.rotY;
    root.scale.setScalar(opts.scale);

    const yellowMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.42, metalness: 0.02 })
    );
    const bellyMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xfff3c4, roughness: 0.5, metalness: 0.0 })
    );
    const hornMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xffe8a3, roughness: 0.35, metalness: 0.05 })
    );
    const blushMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xff7b9c, roughness: 0.6 })
    );
    const eyeMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x16141a, roughness: 0.12, metalness: 0.2 })
    );
    const whiteMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
    );
    const redMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xd92638, roughness: 0.55 })
    );
    const pinkMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xff5fa2, roughness: 0.45 })
    );

    // Chubby pear-shaped torso
    const bodyGeo = this.track(new THREE.SphereGeometry(0.145, 24, 20));
    const body = new THREE.Mesh(bodyGeo, yellowMat);
    body.scale.set(1.06, 1.12, 1.02);
    body.position.set(0, 0.17, 0);
    body.castShadow = true;
    root.add(body);

    // Big cream belly patch
    const bellyGeo = this.track(new THREE.SphereGeometry(0.112, 20, 16));
    const belly = new THREE.Mesh(bellyGeo, bellyMat);
    belly.scale.set(0.95, 1.02, 0.62);
    belly.position.set(0, 0.155, 0.088);
    root.add(belly);

    // Two stubby feet
    const footGeo = this.track(new THREE.SphereGeometry(0.052, 16, 12));
    for (const sx of [-1, 1]) {
      const foot = new THREE.Mesh(footGeo, yellowMat);
      foot.scale.set(1.05, 0.72, 1.25);
      foot.position.set(sx * 0.075, 0.036, 0.03);
      foot.castShadow = true;
      root.add(foot);
    }

    // Two stubby little T-Rex arms (no wings — iconic chubby cartoon yellow dino silhouette!)
    const armGeo = this.track(new THREE.CapsuleGeometry(0.026, 0.055, 6, 12));
    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.132, 0.225, 0.055);
    const lw = new THREE.Mesh(armGeo, yellowMat);
    lw.rotation.z = 0.85;
    lw.rotation.x = 0.35;
    lw.position.set(-0.032, -0.01, 0.022);
    leftWingPivot.add(lw);
    root.add(leftWingPivot);

    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.132, 0.225, 0.055);
    const rw = new THREE.Mesh(armGeo, yellowMat);
    rw.rotation.z = -0.85;
    rw.rotation.x = 0.35;
    rw.position.set(0.032, -0.01, 0.022);
    rightWingPivot.add(rw);
    root.add(rightWingPivot);

    // Big plump dino belly ribs (cute cream stripes)
    const stripeGeo = this.track(new THREE.TorusGeometry(0.088, 0.008, 8, 20, Math.PI * 0.72));
    for (let s = 0; s < 3; s++) {
      const st = new THREE.Mesh(stripeGeo, hornMat);
      st.position.set(0, 0.115 + s * 0.038, 0.072);
      st.rotation.x = Math.PI / 2;
      st.rotation.z = -Math.PI * 0.36;
      root.add(st);
    }

    // Thick curving dino tail with dorsal ridges
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.105, -0.125);
    const tailGeo = this.track(new THREE.ConeGeometry(0.068, 0.22, 16));
    const tailMesh = new THREE.Mesh(tailGeo, yellowMat);
    tailMesh.rotation.x = -Math.PI * 0.58;
    tailMesh.position.set(0, 0.015, -0.085);
    tailPivot.add(tailMesh);
    root.add(tailPivot);

    // Oversized cute chibi head
    const head = new THREE.Group();
    head.position.set(0, 0.38, 0.015);
    const headGeo = this.track(new THREE.SphereGeometry(0.132, 24, 20));
    const headMesh = new THREE.Mesh(headGeo, yellowMat);
    headMesh.scale.set(1.08, 0.96, 1.06);
    headMesh.castShadow = true;
    head.add(headMesh);

    // Cute chubby snout
    const snoutGeo = this.track(new THREE.SphereGeometry(0.068, 18, 14));
    const snout = new THREE.Mesh(snoutGeo, yellowMat);
    snout.scale.set(1.25, 0.78, 0.92);
    snout.position.set(0, -0.022, 0.105);
    head.add(snout);

    // Tiny nostrils
    const nosGeo = this.track(new THREE.SphereGeometry(0.009, 8, 8));
    for (const sx of [-1, 1]) {
      const nos = new THREE.Mesh(nosGeo, eyeMat);
      nos.position.set(sx * 0.024, -0.005, 0.162);
      head.add(nos);
    }

    // Big glossy goofy eyes + twin white sparkle catchlights
    const eyeGeo = this.track(new THREE.SphereGeometry(0.029, 14, 14));
    const glintGeo = this.track(new THREE.SphereGeometry(0.011, 8, 8));
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx * 0.062, 0.032, 0.112);
      head.add(eye);
      const glint = new THREE.Mesh(glintGeo, whiteMat);
      glint.position.set(sx * 0.062 + 0.009, 0.042, 0.136);
      head.add(glint);
    }

    // Rosy blushing cheeks
    const cheekGeo = this.track(new THREE.SphereGeometry(0.024, 12, 10));
    for (const sx of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, blushMat);
      cheek.scale.set(1.2, 0.75, 0.4);
      cheek.position.set(sx * 0.098, -0.012, 0.095);
      head.add(cheek);
    }

    // Cheeky happy open grin + cute expressive eyebrows
    const smileGeo = this.track(new THREE.TorusGeometry(0.042, 0.0085, 8, 16, Math.PI));
    const smile = new THREE.Mesh(smileGeo, redMat);
    smile.rotation.x = Math.PI;
    smile.position.set(0, -0.042, 0.148);
    head.add(smile);

    const browGeo = this.track(new THREE.CapsuleGeometry(0.007, 0.024, 4, 8));
    for (const sx of [-1, 1]) {
      const brow = new THREE.Mesh(browGeo, eyeMat);
      brow.position.set(sx * 0.06, 0.072, 0.112);
      brow.rotation.z = Math.PI / 2 - sx * 0.22;
      head.add(brow);
    }

    // Two tiny cute rounded crown nubs
    const hornGeo = this.track(new THREE.SphereGeometry(0.022, 12, 10));
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, yellowMat);
      horn.scale.set(0.9, 1.35, 0.9);
      horn.position.set(sx * 0.058, 0.122, -0.015);
      horn.rotation.z = -sx * 0.3;
      head.add(horn);
    }

    if (opts.hatType === 'santa') {
      // Tilted mini Santa hat
      const hatGroup = new THREE.Group();
      hatGroup.position.set(0.01, 0.12, -0.01);
      hatGroup.rotation.z = -0.22;
      const brimGeo = this.track(new THREE.TorusGeometry(0.072, 0.02, 10, 20));
      const brim = new THREE.Mesh(brimGeo, whiteMat);
      brim.rotation.x = Math.PI / 2;
      hatGroup.add(brim);
      const coneGeo = this.track(new THREE.ConeGeometry(0.068, 0.15, 16));
      const cone = new THREE.Mesh(coneGeo, redMat);
      cone.position.set(0.01, 0.075, 0);
      cone.rotation.z = -0.18;
      hatGroup.add(cone);
      const pomGeo = this.track(new THREE.SphereGeometry(0.024, 12, 12));
      const pom = new THREE.Mesh(pomGeo, whiteMat);
      pom.position.set(0.036, 0.15, 0);
      hatGroup.add(pom);
      head.add(hatGroup);
    } else {
      // Cute pink bow on top + red scarf
      const bowGeo = this.track(new THREE.SphereGeometry(0.028, 12, 10));
      for (const sx of [-1, 1]) {
        const lobe = new THREE.Mesh(bowGeo, pinkMat);
        lobe.scale.set(1.25, 0.8, 0.6);
        lobe.position.set(sx * 0.034, 0.132, 0.015);
        head.add(lobe);
      }
      const scarfGeo = this.track(new THREE.TorusGeometry(0.095, 0.022, 10, 24));
      const scarf = new THREE.Mesh(scarfGeo, pinkMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 0.285, 0.008);
      root.add(scarf);
    }

    root.add(head);
    this.dragonGroup.add(root);

    return {
      root,
      leftWing: leftWingPivot,
      rightWing: rightWingPivot,
      tail: tailPivot,
      head,
      phase: opts.phase,
      baseY: 0,
    };
  }

  private buildMilkDragonDuo() {
    this.dragonChars.push(
      this.makeChibiDragon({
        scale: 1.05,
        hatType: 'santa',
        x: -0.15,
        z: 0.02,
        rotY: 0.22,
        phase: 0,
      }),
      this.makeChibiDragon({
        scale: 0.94,
        hatType: 'bow',
        x: 0.16,
        z: -0.01,
        rotY: -0.25,
        phase: 1.45,
      })
    );
  }

  private buildPenguinDuckDuo() {
    // 1. Chubby Roly-Poly Penguin (left)
    const pRoot = new THREE.Group();
    pRoot.position.set(-0.14, 0, 0.02);
    pRoot.rotation.y = 0.2;

    const navyMat = this.track(new THREE.MeshStandardMaterial({ color: 0x222c3c, roughness: 0.45 }));
    const whiteMat = this.track(new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.45 }));
    const orangeMat = this.track(new THREE.MeshStandardMaterial({ color: 0xff8c24, roughness: 0.4 }));
    const redMat = this.track(new THREE.MeshStandardMaterial({ color: 0xd93043, roughness: 0.55 }));
    const eyeMat = this.track(new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.1 }));

    const pBody = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.16, 24, 20)), navyMat);
    pBody.scale.set(1.0, 1.24, 0.96);
    pBody.position.set(0, 0.21, 0);
    pBody.castShadow = true;
    pRoot.add(pBody);

    const pBelly = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.125, 20, 16)), whiteMat);
    pBelly.scale.set(0.92, 1.15, 0.65);
    pBelly.position.set(0, 0.19, 0.09);
    pRoot.add(pBelly);

    const pScarf = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.115, 0.024, 10, 24)), redMat);
    pScarf.rotation.x = Math.PI / 2;
    pScarf.position.set(0, 0.32, 0);
    pRoot.add(pScarf);

    const pHead = new THREE.Group();
    pHead.position.set(0, 0.36, 0.02);
    const beak = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.032, 0.075, 12)), orangeMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0, 0.145);
    pHead.add(beak);
    const eyeGeo = this.track(new THREE.SphereGeometry(0.024, 12, 12));
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(sx * 0.056, 0.035, 0.115);
      pHead.add(eye);
    }
    pRoot.add(pHead);

    const flipGeo = this.track(new THREE.SphereGeometry(0.055, 14, 12));
    const pLW = new THREE.Group();
    pLW.position.set(-0.15, 0.24, 0);
    const pLWM = new THREE.Mesh(flipGeo, navyMat);
    pLWM.scale.set(0.45, 1.4, 0.7);
    pLWM.position.set(-0.02, -0.04, 0);
    pLW.add(pLWM);
    pRoot.add(pLW);

    const pRW = new THREE.Group();
    pRW.position.set(0.15, 0.24, 0);
    const pRWM = new THREE.Mesh(flipGeo, navyMat);
    pRWM.scale.set(0.45, 1.4, 0.7);
    pRWM.position.set(0.02, -0.04, 0);
    pRW.add(pRWM);
    pRoot.add(pRW);

    this.penguinGroup.add(pRoot);
    this.penguinChars.push({
      root: pRoot,
      leftWing: pLW,
      rightWing: pRW,
      head: pHead,
      phase: 0,
      baseY: 0,
    });

    // 2. Goofy Propeller-Beanie Rubber Ducky (right)
    const dRoot = new THREE.Group();
    dRoot.position.set(0.17, 0, 0.01);
    dRoot.rotation.y = -0.24;

    const duckMat = this.track(new THREE.MeshStandardMaterial({ color: 0xffe033, roughness: 0.35 }));
    const blueMat = this.track(new THREE.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.45 }));

    const dBody = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.135, 20, 16)), duckMat);
    dBody.scale.set(1.05, 0.92, 1.18);
    dBody.position.set(0, 0.135, 0);
    dBody.castShadow = true;
    dRoot.add(dBody);

    const dHead = new THREE.Group();
    dHead.position.set(0, 0.295, 0.03);
    const dHeadMesh = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.105, 20, 16)), duckMat);
    dHead.add(dHeadMesh);
    const dBill = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.048, 14, 12)), orangeMat);
    dBill.scale.set(1.18, 0.52, 1.15);
    dBill.position.set(0, -0.015, 0.102);
    dHead.add(dBill);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.scale.setScalar(0.88);
      eye.position.set(sx * 0.048, 0.028, 0.09);
      dHead.add(eye);
    }

    // Mini propeller beanie on ducky's head!
    const beanie = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.072, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      blueMat
    );
    beanie.position.set(0, 0.055, 0);
    dHead.add(beanie);
    const propPivot = new THREE.Group();
    propPivot.position.set(0, 0.132, 0);
    const blade = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.13, 0.008, 0.022)), redMat);
    propPivot.add(blade);
    dHead.add(propPivot);
    dRoot.add(dHead);

    this.penguinGroup.add(dRoot);
    this.penguinChars.push({
      root: dRoot,
      head: dHead,
      propeller: propPivot,
      phase: 1.2,
      baseY: 0,
    });
  }

  private buildSunglassesFrog() {
    const root = new THREE.Group();
    root.position.set(0, 0, 0.02);

    const greenMat = this.track(new THREE.MeshStandardMaterial({ color: 0x52c44d, roughness: 0.42 }));
    const bellyMat = this.track(new THREE.MeshStandardMaterial({ color: 0xd9f5b8, roughness: 0.5 }));
    const shadeMat = this.track(new THREE.MeshStandardMaterial({ color: 0x111218, roughness: 0.12, metalness: 0.65 }));
    const cupMat = this.track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }));
    const coffeeMat = this.track(new THREE.MeshStandardMaterial({ color: 0x4b2b18, roughness: 0.3 }));
    const whiteMat = this.track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
    const redMat = this.track(new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 }));

    // Plump sitting frog body
    const body = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.17, 24, 18)), greenMat);
    body.scale.set(1.12, 0.96, 1.0);
    body.position.set(0, 0.16, 0);
    body.castShadow = true;
    root.add(body);

    const belly = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.13, 18, 14)), bellyMat);
    belly.scale.set(1.0, 0.9, 0.62);
    belly.position.set(0, 0.15, 0.105);
    root.add(belly);

    // Wide frog head + giant bulging eyes on top + cool black sunglasses
    const head = new THREE.Group();
    head.position.set(0, 0.33, 0.02);
    const hMesh = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.145, 22, 18)), greenMat);
    hMesh.scale.set(1.22, 0.78, 1.02);
    head.add(hMesh);

    for (const sx of [-1, 1]) {
      const eyeBump = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.056, 16, 14)), greenMat);
      eyeBump.position.set(sx * 0.088, 0.085, 0.05);
      head.add(eyeBump);
      const sclera = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.042, 14, 12)), whiteMat);
      sclera.position.set(sx * 0.088, 0.088, 0.088);
      head.add(sclera);
      // Cool sunglasses lens over each bulging eye
      const lens = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.088, 0.052, 0.018)), shadeMat);
      lens.position.set(sx * 0.082, 0.082, 0.128);
      head.add(lens);
    }
    const bridge = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.06, 0.014, 0.016)), shadeMat);
    bridge.position.set(0, 0.088, 0.128);
    head.add(bridge);

    // Wide goofy frog grin
    const grin = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.068, 0.01, 8, 18, Math.PI)), redMat);
    grin.rotation.x = Math.PI;
    grin.position.set(0, -0.015, 0.13);
    head.add(grin);
    root.add(head);

    // Right arm holding a tiny coffee mug ("摸鱼咖啡")
    const rightArm = new THREE.Group();
    rightArm.position.set(0.16, 0.21, 0.06);
    const cup = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.036, 0.03, 0.068, 16)), cupMat);
    cup.position.set(0.035, 0.01, 0.05);
    rightArm.add(cup);
    const brew = new THREE.Mesh(this.track(new THREE.CircleGeometry(0.031, 16)), coffeeMat);
    brew.rotation.x = -Math.PI / 2;
    brew.position.set(0.035, 0.045, 0.05);
    rightArm.add(brew);
    root.add(rightArm);

    this.frogGroup.add(root);
    this.frogChars.push({ root, head, rightWing: rightArm, phase: 0, baseY: 0 });
  }

  private buildGrumpyOrangeCat() {
    const root = new THREE.Group();
    root.position.set(0, 0, 0.02);

    const orangeMat = this.track(new THREE.MeshStandardMaterial({ color: 0xf4973c, roughness: 0.48 }));
    const creamMat = this.track(new THREE.MeshStandardMaterial({ color: 0xfff0d4, roughness: 0.52 }));
    const stripeMat = this.track(new THREE.MeshStandardMaterial({ color: 0xc95b14, roughness: 0.5 }));
    const eyeMat = this.track(new THREE.MeshStandardMaterial({ color: 0x15141a, roughness: 0.12 }));
    const goldMat = this.track(new THREE.MeshStandardMaterial({ color: 0xffd15c, metalness: 0.85, roughness: 0.2 }));

    // Ultra-chubby loaf orange tabby body
    const body = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.185, 24, 20)), orangeMat);
    body.scale.set(1.15, 1.02, 1.08);
    body.position.set(0, 0.18, 0);
    body.castShadow = true;
    root.add(body);

    const chest = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.125, 18, 14)), creamMat);
    chest.scale.set(0.95, 0.95, 0.65);
    chest.position.set(0, 0.17, 0.125);
    root.add(chest);

    // Swishing cat tail
    const tail = new THREE.Group();
    tail.position.set(0, 0.12, -0.17);
    const tailMesh = new THREE.Mesh(this.track(new THREE.CapsuleGeometry(0.026, 0.16, 6, 12)), stripeMat);
    tailMesh.rotation.x = -0.7;
    tailMesh.position.set(0, 0.07, -0.06);
    tail.add(tailMesh);
    root.add(tail);

    // Round grumpy cat head + triangular ears + mini gold crown
    const head = new THREE.Group();
    head.position.set(0, 0.37, 0.02);
    const hMesh = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.145, 24, 20)), orangeMat);
    hMesh.scale.set(1.12, 0.94, 1.02);
    head.add(hMesh);

    const earGeo = this.track(new THREE.ConeGeometry(0.048, 0.09, 12));
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, orangeMat);
      ear.position.set(sx * 0.095, 0.115, 0);
      ear.rotation.z = -sx * 0.32;
      head.add(ear);
      // Grumpy slanted eyebrows + round eyes
      const eye = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.024, 12, 12)), eyeMat);
      eye.position.set(sx * 0.056, 0.012, 0.128);
      head.add(eye);
      const brow = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.048, 0.012, 0.012)), stripeMat);
      brow.position.set(sx * 0.055, 0.042, 0.135);
      brow.rotation.z = sx * 0.38; // Grumpy V-brows!
      head.add(brow);
    }
    // Tiny golden king crown
    const crown = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.048, 0.038, 0.045, 6)), goldMat);
    crown.position.set(0, 0.145, 0.01);
    head.add(crown);
    root.add(head);

    this.catGroup.add(root);
    this.catChars.push({ root, head, tail, phase: 0, baseY: 0 });
  }

  private buildChubbyPanda() {
    const root = new THREE.Group();
    root.position.set(0, 0, 0.02);

    const whiteMat = this.track(new THREE.MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.5 }));
    const blackMat = this.track(new THREE.MeshStandardMaterial({ color: 0x1a1b22, roughness: 0.45 }));
    const bambooMat = this.track(new THREE.MeshStandardMaterial({ color: 0x5bc954, roughness: 0.4 }));

    const body = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.18, 24, 20)), whiteMat);
    body.scale.set(1.12, 1.05, 1.02);
    body.position.set(0, 0.18, 0);
    body.castShadow = true;
    root.add(body);

    // Black shoulder band
    const band = new THREE.Mesh(this.track(new THREE.TorusGeometry(0.145, 0.042, 10, 24)), blackMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.255, 0);
    root.add(band);

    // Panda head
    const head = new THREE.Group();
    head.position.set(0, 0.38, 0.02);
    const hMesh = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.145, 24, 20)), whiteMat);
    hMesh.scale.set(1.14, 0.96, 1.04);
    head.add(hMesh);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.046, 14, 12)), blackMat);
      ear.position.set(sx * 0.115, 0.115, 0);
      head.add(ear);
      const patch = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.042, 14, 12)), blackMat);
      patch.scale.set(0.85, 1.15, 0.55);
      patch.position.set(sx * 0.058, 0.018, 0.125);
      patch.rotation.z = -sx * 0.25;
      head.add(patch);
      const dot = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.012, 8, 8)), whiteMat);
      dot.position.set(sx * 0.056, 0.024, 0.148);
      head.add(dot);
    }
    const nose = new THREE.Mesh(this.track(new THREE.SphereGeometry(0.022, 10, 10)), blackMat);
    nose.scale.set(1.3, 0.8, 0.8);
    nose.position.set(0, -0.015, 0.148);
    head.add(nose);
    root.add(head);

    // Glowing green bamboo shoot held in front
    const bamboo = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.018, 0.022, 0.28, 12)), bambooMat);
    bamboo.position.set(0.11, 0.24, 0.14);
    bamboo.rotation.z = 0.35;
    root.add(bamboo);

    this.pandaGroup.add(root);
    this.pandaChars.push({ root, head, phase: 0, baseY: 0 });
  }

  /** Imports a local PNG cutout standee OR .glb/.gltf 3D model directly into the snow globe! */
  public setCustomFigurineFile(file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const lower = file.name.toLowerCase();

      // Clear previous custom figurine
      if (this.customModelRoot) {
        this.customGroup.remove(this.customModelRoot);
        this.customModelRoot = null;
      }
      if (this.customTex) {
        this.customTex.dispose();
        this.customTex = null;
      }

      if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
        const loader = new GLTFLoader();
        loader.load(
          url,
          (gltf) => {
            URL.revokeObjectURL(url);
            const obj = gltf.scene;
            const box = new THREE.Box3().setFromObject(obj);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            const scale = 0.56 / maxDim;
            obj.scale.setScalar(scale);
            obj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
            const holder = new THREE.Group();
            holder.add(obj);
            this.customModelRoot = holder;
            this.customGroup.add(holder);
            resolve();
          },
          undefined,
          (err) => {
            URL.revokeObjectURL(url);
            reject(err);
          }
        );
      } else {
        // Transparent PNG / Photo 3D Standee inside the snow globe
        const loader = new THREE.TextureLoader();
        loader.load(
          url,
          (tex) => {
            URL.revokeObjectURL(url);
            tex.colorSpace = THREE.SRGBColorSpace;
            const img = tex.image as { width?: number; height?: number } | undefined;
            const aspect = img?.width && img?.height ? img.width / img.height : 1;
            const h = 0.56;
            const w = Math.min(0.62, Math.max(0.28, h * aspect));
            const plane = new THREE.Mesh(
              new THREE.PlaneGeometry(w, h),
              new THREE.MeshBasicMaterial({
                map: tex,
                transparent: true,
                alphaTest: 0.08,
                side: THREE.DoubleSide,
              })
            );
            plane.position.set(0, h * 0.5, 0.02);
            const holder = new THREE.Group();
            holder.add(plane);
            this.customTex = tex;
            this.customModelRoot = holder;
            this.customGroup.add(holder);
            resolve();
          },
          undefined,
          (err) => {
            URL.revokeObjectURL(url);
            reject(err);
          }
        );
      }
    });
  }

  public setMode(mode: FigurineMode) {
    this.mode = mode;
    this.dragonGroup.visible = mode === 'dragon';
    this.penguinGroup.visible = mode === 'penguin';
    this.frogGroup.visible = mode === 'frog';
    this.catGroup.visible = mode === 'cat';
    this.pandaGroup.visible = mode === 'panda';
    this.customGroup.visible = mode === 'custom';
  }

  public update(_dt: number, elapsed: number) {
    if (this.mode === 'dragon') {
      for (const ch of this.dragonChars) {
        const hopPhase = elapsed * 5.2 + ch.phase;
        const hop = Math.max(0, Math.sin(hopPhase));
        const squish = Math.sin(hopPhase * 2.0) * 0.06;
        ch.root.position.y = ch.baseY + hop * 0.065;
        const baseScale = ch.phase === 0 ? 1.05 : 0.94;
        ch.root.scale.set(
          baseScale * (1 - squish * 0.7),
          baseScale * (1 + squish),
          baseScale * (1 - squish * 0.7)
        );
        ch.root.rotation.z = Math.sin(elapsed * 3.8 + ch.phase) * 0.11;
        if (ch.leftWing) ch.leftWing.rotation.z = 0.25 + Math.sin(elapsed * 11.0 + ch.phase) * 0.45;
        if (ch.rightWing) ch.rightWing.rotation.z = -0.25 - Math.sin(elapsed * 11.0 + ch.phase) * 0.45;
        if (ch.tail) ch.tail.rotation.y = Math.sin(elapsed * 9.5 + ch.phase) * 0.45;
        if (ch.head) ch.head.rotation.z = Math.sin(elapsed * 4.5 + ch.phase) * 0.12;
      }
    } else if (this.mode === 'penguin') {
      for (const ch of this.penguinChars) {
        const waddle = Math.sin(elapsed * 6.0 + ch.phase);
        ch.root.rotation.z = waddle * 0.16;
        ch.root.position.y = ch.baseY + Math.abs(waddle) * 0.025;
        if (ch.leftWing) ch.leftWing.rotation.z = 0.2 + Math.abs(waddle) * 0.55;
        if (ch.rightWing) ch.rightWing.rotation.z = -0.2 - Math.abs(waddle) * 0.55;
        if (ch.head) ch.head.rotation.y = Math.sin(elapsed * 3.2 + ch.phase) * 0.22;
        if (ch.propeller) ch.propeller.rotation.y = elapsed * 14.0;
      }
    } else if (this.mode === 'frog') {
      for (const ch of this.frogChars) {
        const bob = Math.sin(elapsed * 5.0);
        if (ch.head) ch.head.rotation.x = bob * 0.14;
        if (ch.rightWing) ch.rightWing.rotation.z = Math.sin(elapsed * 2.6) * 0.16;
        ch.root.position.y = Math.max(0, bob) * 0.028;
      }
    } else if (this.mode === 'cat') {
      for (const ch of this.catChars) {
        if (ch.tail) ch.tail.rotation.z = Math.sin(elapsed * 5.5) * 0.45;
        if (ch.head) ch.head.rotation.z = Math.sin(elapsed * 2.2) * 0.08;
        ch.root.scale.set(1, 1 + Math.sin(elapsed * 3.0) * 0.025, 1);
      }
    } else if (this.mode === 'panda') {
      for (const ch of this.pandaChars) {
        ch.root.rotation.z = Math.sin(elapsed * 3.4) * 0.12;
        if (ch.head) ch.head.rotation.y = Math.sin(elapsed * 2.5) * 0.18;
      }
    } else if (this.mode === 'custom' && this.customModelRoot) {
      const hop = Math.max(0, Math.sin(elapsed * 4.2));
      this.customModelRoot.position.y = hop * 0.04;
      this.customModelRoot.rotation.z = Math.sin(elapsed * 2.8) * 0.06;
    }
  }

  public dispose() {
    if (this.customTex) this.customTex.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
