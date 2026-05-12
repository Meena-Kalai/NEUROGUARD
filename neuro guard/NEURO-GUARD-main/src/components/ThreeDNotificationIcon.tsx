import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';

interface ThreeDNotificationIconProps {
  hasNotifications?: boolean;
  className?: string;
}

const ThreeDNotificationIcon: React.FC<ThreeDNotificationIconProps> = ({ hasNotifications, className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const bellRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Scene setup
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    camera.position.z = 2;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(40, 40);
    renderer.setPixelRatio(window.devicePixelRatio);
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0x10b981, 2, 10);
    pointLight.position.set(2, 2, 2);
    scene.add(pointLight);

    // Bell Geometry (Simplified 3D Bell)
    const bellGroup = new THREE.Group();
    
    // Main body
    const bodyGeo = new THREE.CylinderGeometry(0.3, 0.6, 0.7, 32);
    const bodyMat = new THREE.MeshStandardMaterial({ 
      color: hasNotifications ? 0x10b981 : 0x64748b,
      metalness: 0.8,
      roughness: 0.2,
      emissive: hasNotifications ? 0x10b981 : 0x000000,
      emissiveIntensity: hasNotifications ? 0.5 : 0
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    bellGroup.add(body);

    // Top part
    const topGeo = new THREE.SphereGeometry(0.3, 32, 32, 0, Math.PI * 2, 0, Math.PI / 2);
    const top = new THREE.Mesh(topGeo, bodyMat);
    top.position.y = 0.35;
    bellGroup.add(top);

    // Bottom ring
    const ringGeo = new THREE.TorusGeometry(0.6, 0.05, 16, 100);
    const ring = new THREE.Mesh(ringGeo, bodyMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.35;
    bellGroup.add(ring);

    // Clapper
    const clapperGeo = new THREE.SphereGeometry(0.15, 16, 16);
    const clapper = new THREE.Mesh(clapperGeo, bodyMat);
    clapper.position.y = -0.45;
    bellGroup.add(clapper);

    scene.add(bellGroup);
    bellRef.current = bellGroup;

    // Animation
    let frame = 0;
    const animate = () => {
      requestAnimationFrame(animate);
      frame += 0.05;

      if (bellRef.current) {
        if (hasNotifications) {
          // Swing animation
          bellRef.current.rotation.z = Math.sin(frame * 2) * 0.3;
          bellRef.current.rotation.y += 0.02;
          
          // Pulse intensity
          bodyMat.emissiveIntensity = 0.5 + Math.sin(frame * 4) * 0.3;
        } else {
          // Subtle idle rotation
          bellRef.current.rotation.y += 0.01;
          bellRef.current.rotation.z = 0;
          bodyMat.emissiveIntensity = 0;
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      if (rendererRef.current && containerRef.current) {
        containerRef.current.removeChild(rendererRef.current.domElement);
      }
      renderer.dispose();
    };
  }, [hasNotifications]);

  return (
    <div 
      ref={containerRef} 
      className={`w-10 h-10 flex items-center justify-center ${className}`}
    />
  );
};

export default ThreeDNotificationIcon;
