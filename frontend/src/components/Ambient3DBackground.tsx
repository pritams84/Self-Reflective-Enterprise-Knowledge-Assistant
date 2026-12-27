import { useTheme } from "../context/ThemeContext";

/**
 * Theme-aware 3D architectural glass background using approved studio renders.
 * Renders only the active theme image to avoid duplicate downloads.
 */
export function Ambient3DBackground() {
  const { dark } = useTheme();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <img
        src={dark ? "/images/landing-bg-dark.jpg" : "/images/landing-bg-light.jpg"}
        alt=""
        className="h-full w-full object-cover object-center opacity-90"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-primary/35 via-primary/20 to-primary/85" />
    </div>
  );
}
