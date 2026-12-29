import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export default function HostedAvatar({ still, viseme, room }: { still: boolean; viseme: number; room: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const motion = useRef({ still, viseme, room });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    motion.current = { still, viseme, room };
  }, [still, viseme, room]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.domElement.setAttribute('aria-hidden', 'true');
    element.append(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 12);
    const avatar = new THREE.Group();
    const head = new THREE.Group();
    head.position.y = 0.4;
    avatar.add(head);
    scene.add(avatar, new THREE.HemisphereLight('#e6f7ff', '#3a5065', 2.3));
    const key = new THREE.DirectionalLight('#e4fbff', 3.0);
    key.position.set(-2, 3, 4);
    scene.add(key);

    const pearl = new THREE.MeshStandardMaterial({ color: '#ddeaf0', metalness: 0.32, roughness: 0.32 });
    const metal = new THREE.MeshStandardMaterial({ color: '#42637d', metalness: 0.6, roughness: 0.38 });
    const glass = new THREE.MeshStandardMaterial({ color: '#12293c', metalness: 0.4, roughness: 0.24 });
    const light = new THREE.MeshBasicMaterial({ color: '#a6f7ff' });
    const sphere = new THREE.SphereGeometry(1, 32, 24);
    const ring = new THREE.TorusGeometry(1, 0.025, 12, 64);

    function addMesh(parent: THREE.Group, material: THREE.Material, scale: [number, number, number],
      position: [number, number, number], geometry: THREE.BufferGeometry = sphere) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.scale.set(...scale);
      mesh.position.set(...position);
      parent.add(mesh);
      return mesh;
    }

    addMesh(avatar, metal, [0.42, 0.4, 0.29], [0, -0.32, 0]);
    addMesh(avatar, pearl, [0.52, 0.2, 0.31], [0, -0.12, 0.02]);
    addMesh(avatar, light, [0.052, 0.052, 0.016], [0, -0.19, 0.31]);
    addMesh(head, pearl, [0.51, 0.38, 0.37], [0, 0, 0]);
    addMesh(head, glass, [0.42, 0.26, 0.15], [0, -0.02, 0.28]);
    addMesh(head, metal, [0.09, 0.145, 0.14], [-0.49, -0.015, 0]);
    addMesh(head, metal, [0.09, 0.145, 0.14], [0.49, -0.015, 0]);
    const eyes = [-0.145, 0.145].map(x => addMesh(head, light, [0.066, 0.038, 0.018], [x, 0.01, 0.424]));
    const mouth = addMesh(head, light, [0.078, 0.009, 0.012], [0, -0.10, 0.423]);
    const halo = addMesh(avatar, metal, [0.72, 0.72, 0.72], [0, -0.76, -0.03], ring);
    halo.rotation.x = Math.PI / 2;

    let frame = 0;
    const resize = () => {
      const { clientWidth, clientHeight } = element;
      if (!clientWidth || !clientHeight) return;
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(clientWidth, clientHeight, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    const start = performance.now();
    let firstFrame = true;
    renderer.setAnimationLoop(now => {
      if (document.hidden) return;
      const { still, room, viseme } = motion.current;
      const time = still ? 0 : (now - start) / 1000;
      const blink = time % 4.6 > 4.48 ? 0.15 : 1;
      avatar.position.y = Math.sin(time * 1.45) * 0.045;
      head.rotation.y = Math.sin(time * 0.68) * 0.16;
      eyes.forEach(eye => { eye.scale.y = 0.038 * blink; });
      mouth.scale.y = 0.009 + (still ? 0 : viseme * 0.035);
      camera.position.set(0, 0.18, (room ? 4.15 : 3.25) * Math.max(1, 0.75 / camera.aspect));
      camera.lookAt(0, 0.07, 0);
      renderer.render(scene, camera);
      if (firstFrame) {
        firstFrame = false;
        frame = requestAnimationFrame(() => setReady(true));
      }
    });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.setAnimationLoop(null);
      renderer.dispose();
      renderer.domElement.remove();
      [sphere, ring, pearl, metal, glass, light].forEach(resource => resource.dispose());
    };
  }, []);

  return <div className="avatar-canvas" ref={host} role="img" aria-label="Hosted Starmy avatar" data-avatar-ready={ready}>
    {!ready&&<div className="avatar-placeholder" aria-hidden="true"><i/></div>}
  </div>;
}
