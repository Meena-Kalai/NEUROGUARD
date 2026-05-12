import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

const CosmicWeb: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!containerRef.current) return;

    // Scene setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 2000);
    camera.position.z = 800;

    const renderer = new THREE.WebGLRenderer({ 
      antialias: true, 
      alpha: true,
      powerPreference: "high-performance"
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);

    // Particles
    const particleCount = 1200; // Increased count for more density
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);
    const velocities = new Float32Array(particleCount * 3);
    const originalPositions = new Float32Array(particleCount * 3);

    const colorPalette = [
      new THREE.Color('#10b981'), // Emerald
      new THREE.Color('#3b82f6'), // Blue
      new THREE.Color('#8b5cf6'), // Purple
      new THREE.Color('#06b6d4'), // Cyan
      new THREE.Color('#f59e0b'), // Amber
      new THREE.Color('#ffffff'), // White for stars
    ];

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const x = (Math.random() - 0.5) * 2500;
      const y = (Math.random() - 0.5) * 2500;
      const z = (Math.random() - 0.5) * 2500;
      
      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
      
      originalPositions[i3] = x;
      originalPositions[i3 + 1] = y;
      originalPositions[i3 + 2] = z;

      const color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;

      sizes[i] = Math.random() * 8 + 2;

      velocities[i3] = (Math.random() - 0.5) * 0.5;
      velocities[i3 + 1] = (Math.random() - 0.5) * 0.5;
      velocities[i3 + 2] = (Math.random() - 0.5) * 0.5;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    // Custom Shader Material for glowing particles
    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
      },
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        uniform float time;
        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float pulse = 0.8 + 0.2 * sin(time * 2.0 + position.x * 0.01);
          gl_PointSize = size * pulse * (1000.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          float dist = distance(gl_PointCoord, vec2(0.5));
          if (dist > 0.5) discard;
          float alpha = smoothstep(0.5, 0.2, dist);
          gl_FragColor = vec4(vColor, alpha * 0.8);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // Background Starfield (Static depth)
    const starCount = 3000;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      starPositions[i3] = (Math.random() - 0.5) * 4000;
      starPositions[i3 + 1] = (Math.random() - 0.5) * 4000;
      starPositions[i3 + 2] = (Math.random() - 0.5) * 4000;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.5,
      color: 0xffffff,
      transparent: true,
      opacity: 0.4,
      sizeAttenuation: true
    });
    const starfield = new THREE.Points(starGeo, starMat);
    scene.add(starfield);

    // Nebula Clouds (Enhanced)
    const nebulaCount = 8;
    const nebulas: THREE.Mesh[] = [];
    for (let i = 0; i < nebulaCount; i++) {
      const nebulaGeo = new THREE.SphereGeometry(Math.random() * 600 + 300, 32, 32);
      const nebulaMat = new THREE.MeshBasicMaterial({
        color: colorPalette[Math.floor(Math.random() * (colorPalette.length - 1))],
        transparent: true,
        opacity: 0.02,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
      });
      const nebula = new THREE.Mesh(nebulaGeo, nebulaMat);
      nebula.position.set(
        (Math.random() - 0.5) * 1500,
        (Math.random() - 0.5) * 1500,
        (Math.random() - 0.5) * 1500
      );
      scene.add(nebula);
      nebulas.push(nebula);
    }

    // Lines (Web) - Enhanced with dynamic opacity
    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
    });

    const lineGeometry = new THREE.BufferGeometry();
    const linePositions = new Float32Array(particleCount * 50 * 3); 
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
    scene.add(lines);

    // Animation
    let time = 0;
    const animate = () => {
      time += 0.01;
      material.uniforms.time.value = time;

      const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
      const linePosAttr = lineGeometry.getAttribute('position') as THREE.BufferAttribute;
      
      let lineIdx = 0;
      const maxDist = 300;

      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        
        // Update positions with subtle drift
        posAttr.array[i3] += velocities[i3] + Math.sin(time * 0.5 + i) * 0.1;
        posAttr.array[i3 + 1] += velocities[i3 + 1] + Math.cos(time * 0.5 + i) * 0.1;
        posAttr.array[i3 + 2] += velocities[i3 + 2];

        // Boundaries
        if (Math.abs(posAttr.array[i3]) > 1200) velocities[i3] *= -1;
        if (Math.abs(posAttr.array[i3 + 1]) > 1200) velocities[i3 + 1] *= -1;
        if (Math.abs(posAttr.array[i3 + 2]) > 1200) velocities[i3 + 2] *= -1;

        // Mouse interaction (Attraction/Repulsion)
        const dx = mouseRef.current.x - posAttr.array[i3];
        const dy = mouseRef.current.y - posAttr.array[i3 + 1];
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < 500) {
          const force = (500 - dist) / 500;
          posAttr.array[i3] -= dx * force * 0.02;
          posAttr.array[i3 + 1] -= dy * force * 0.02;
        }

        // Connect lines (Optimized)
        if (i % 4 === 0) { // Only check every 4th for performance
          for (let j = i + 1; j < particleCount; j++) {
            if (j % 5 !== 0) continue; 
            const j3 = j * 3;
            const ldx = posAttr.array[i3] - posAttr.array[j3];
            const ldy = posAttr.array[i3 + 1] - posAttr.array[j3 + 1];
            const ldz = posAttr.array[i3 + 2] - posAttr.array[j3 + 2];
            const ldist = Math.sqrt(ldx * ldx + ldy * ldy + ldz * ldz);

            if (ldist < maxDist && lineIdx < linePositions.length - 6) {
              linePosAttr.array[lineIdx++] = posAttr.array[i3];
              linePosAttr.array[lineIdx++] = posAttr.array[i3 + 1];
              linePosAttr.array[lineIdx++] = posAttr.array[i3 + 2];
              linePosAttr.array[lineIdx++] = posAttr.array[j3];
              linePosAttr.array[lineIdx++] = posAttr.array[j3 + 1];
              linePosAttr.array[lineIdx++] = posAttr.array[j3 + 2];
            }
          }
        }
      }

      posAttr.needsUpdate = true;
      linePosAttr.needsUpdate = true;
      lineGeometry.setDrawRange(0, lineIdx / 3);

      // Rotate scene slowly
      scene.rotation.y += 0.0005;
      scene.rotation.z += 0.0002;

      // Rotate nebulas
      nebulas.forEach((nebula, i) => {
        nebula.rotation.y += 0.001 * (i + 1);
        nebula.rotation.x += 0.0005 * (i + 1);
      });

      // Camera parallax & movement
      camera.position.x += (mouseRef.current.x * 0.2 - camera.position.x) * 0.02;
      camera.position.y += (mouseRef.current.y * 0.2 - camera.position.y) * 0.02;
      camera.position.z = 800 + Math.sin(time * 0.2) * 100;
      camera.lookAt(scene.position);

      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    };

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    const handleMouseMove = (e: MouseEvent) => {
      // Map mouse to 3D space
      mouseRef.current.x = (e.clientX - window.innerWidth / 2) * 1.5;
      mouseRef.current.y = -(e.clientY - window.innerHeight / 2) * 1.5;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove);

    animate();

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      if (containerRef.current) {
        containerRef.current.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div 
      ref={containerRef} 
      className="fixed inset-0 pointer-events-none z-0"
      style={{ background: 'radial-gradient(circle at center, #0f172a 0%, #020617 100%)' }}
    />
  );
};

export default CosmicWeb;
