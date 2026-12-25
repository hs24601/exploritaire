// Takes the picture of each building for its plan card: node tools/belltown-art-playwright.cjs (the dev server must be running on 5178).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '../public/assets/runtime/belltown/v1');
const executablePath = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
(async () => {
  const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5178/favicon.svg');
  const pictures = await page.evaluate(async () => {
    const at = '/src/belltown/world/shapes.ts', from = (await (await fetch(at)).text()).match(/from "([^"]*deps\/three\.js[^"]*)"/)[1];
    const THREE = await import(from), { shapeOf, bellShape, BELLS } = await import(at), { join } = await import('/src/furrow3d/engine/craft.ts');
    const size = 192, canvas = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas'); canvas.width = canvas.height = size;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size, false); renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff0d2', 3.4), camera = new THREE.PerspectiveCamera(20, 1, 0.1, 100), material = new THREE.MeshLambertMaterial({ vertexColors: true });
    sun.position.set(6, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
    scene.add(sun, new THREE.HemisphereLight('#cfe0ff', '#8a7a5a', 2.1));
    const kinds = { cottage: ['cottage', 0], garden: ['garden', 0], woodlot: ['woodlot', 0], yard: ['yard', 0], kitchen: ['kitchen', 0], chime: ['chime', 0], lanterns: ['lanterns', 0], smithy: ['smithy', 0], tavern: ['tavern', 0], tailor: ['tailor', 0], workshop: ['workshop', 0], school: ['school', 0], clinic: ['clinic', 0], guild: ['guild', 0], drill: ['drill', 0], tower: ['tower', 0, 1], great: ['tower', 0, 2] }, made = {};
    for (const [name, [kind, n, bell]] of Object.entries(kinds)) {
      const shape = shapeOf(kind, n, bell), root = new THREE.Group(), add = (g, m = material) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); return mesh; };
      add(join(shape.pieces)); if (shape.crops) add(shape.crops); if (shape.glass) add(shape.glass, new THREE.MeshLambertMaterial({ color: '#ffcf7d', emissive: '#c07a20' }));
      if (kind === 'tower') { const { at, size: big } = BELLS[bell]; const hung = add(bellShape()); hung.position.y = at; hung.scale.setScalar(big); }
      scene.add(root);
      const box = new THREE.Box3().setFromObject(root), ball = box.getBoundingSphere(new THREE.Sphere()), turn = 0.5, tilt = kind === 'garden' || kind === 'woodlot' || kind === 'drill' ? 0.62 : 0.36, far = ball.radius / Math.sin(10 * Math.PI / 180) * 0.93;
      camera.position.set(ball.center.x + Math.sin(turn) * Math.cos(tilt) * far, ball.center.y + Math.sin(tilt) * far, ball.center.z + Math.cos(turn) * Math.cos(tilt) * far); camera.lookAt(ball.center);
      renderer.render(scene, camera);
      made[name] = canvas.toDataURL('image/webp', 0.9);
      scene.remove(root);
    }
    // The hat of each kind of work, for faces and lists.
    const { HATS } = await import('/src/belltown/world/clothes.ts');
    renderer.setSize(96, 96, false);
    for (const [love, hat] of Object.entries(HATS)) {
      const mesh = new THREE.Mesh(hat(true), material); scene.add(mesh);
      const ball = new THREE.Box3().setFromObject(mesh).getBoundingSphere(new THREE.Sphere()), far = ball.radius / Math.sin(10 * Math.PI / 180) * 0.86;
      camera.position.set(ball.center.x + Math.sin(0.42) * far, ball.center.y + 0.24 * far, ball.center.z + Math.cos(0.42) * far); camera.lookAt(ball.center);
      renderer.render(scene, camera); made[`hat-${love}`] = canvas.toDataURL('image/webp', 0.9); scene.remove(mesh);
    }
    // The marks on the party's cards.
    const { MARK } = await import('/src/belltown/world/arms.ts');
    for (const [arm, shape] of Object.entries(MARK)) {
      const mesh = new THREE.Mesh(shape(), material); scene.add(mesh);
      const ball = new THREE.Box3().setFromObject(mesh).getBoundingSphere(new THREE.Sphere()), far = ball.radius / Math.sin(10 * Math.PI / 180) * 0.94;
      camera.position.set(ball.center.x + Math.sin(0.22) * far, ball.center.y + 0.12 * far, ball.center.z + Math.cos(0.22) * far); camera.lookAt(ball.center);
      renderer.render(scene, camera); made[`arm-${arm}`] = canvas.toDataURL('image/webp', 0.9); scene.remove(mesh);
    }
    return made;
  });
  fs.mkdirSync(out, { recursive: true });
  for (const [name, url] of Object.entries(pictures)) fs.writeFileSync(path.join(out, `${name}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  // One sheet to look them all over at once.
  await page.goto('about:blank');
  await page.setContent(`<body style="margin:0;background:#f0dcb0;display:flex;flex-wrap:wrap;width:960px">${Object.entries(pictures).map(([, url]) => `<img src="${url}">`).join('')}</body>`);
  await page.setViewportSize({ width: 960, height: 800 });
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await browser.close();
  console.log(Object.keys(pictures).join(' '));
})();
