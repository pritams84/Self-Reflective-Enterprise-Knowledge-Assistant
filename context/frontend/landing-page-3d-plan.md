# Landing Page 3D Background & Optimization Plan

## 1. Performance-First 3D Strategy
- **Zero WebGL / Three.js bloat:** Avoids adding ~600 KB+ of heavy 3D runtime JS.
- **Pure CSS Composited 3D:** Uses `perspective(1200px)`, `rotateX(62deg)`, `translateZ(...)`, and `will-change: transform` so animations run on the GPU at 60fps.
- **Reduced Motion Safe:** All gentle floating motion is wrapped in `motion-safe:` so `prefers-reduced-motion: reduce` users see a crisp static spatial scene.

## 2. Visual Layers (Back to Front)
1. **Base Canvas:** Theme-aware `--bg-primary` (`#eef2f6` light / `#0b0f19` dark).
2. **Ambient Radial Depth:** Soft cobalt (`accent`) + subtle slate glow behind the hero.
3. **3D Perspective Grid Plane:** Fine architectural grid receding toward the horizon with radial edge mask so borders never cut harshly.
4. **Floating Translucent Glass Planes:** 3 tilted, layered glass cards (`backdrop-blur-md`, hairline border, soft ambient shadow) adding genuine 3D depth without distracting from text.
5. **Foreground Content:** Sticky navbar, clean plain-language hero, interactive Sample Preview, and 2-column trust strip (`0016`).
