type AmbientSection = "overview" | "news" | "schedule" | "finance" | "converter" | "scanner";

export default function AmbientBackground({ section }: { section: AmbientSection }) {
  return (
    <div className={`ambient-scene ambient-scene-${section}`} aria-hidden="true">
      <div className="ambient-glow ambient-glow-moss" />
      <div className="ambient-glow ambient-glow-coral" />
      <div className="ambient-dust">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="ambient-vfx-layer" aria-hidden="true">
        <span className="vfx-spark" style={{ "--dx": "30px", "--dy": "-50px" } as any} />
        <span className="vfx-spark" style={{ "--dx": "-20px", "--dy": "-60px", animationDelay: "0.4s" } as any} />
        <span className="vfx-spark" style={{ "--dx": "40px", "--dy": "-30px", animationDelay: "0.8s" } as any} />
      </div>
      <div className="ambient-object-stage">
        <div className={`ambient-object ambient-object-${section}`}>
          <span className="ambient-object-ring ambient-object-ring-one" />
          <span className="ambient-object-ring ambient-object-ring-two" />
          <span className="ambient-object-ring ambient-object-ring-three" />
          <span className="ambient-object-sphere">
            <span className="ambient-object-highlight" />
          </span>
          <span className="ambient-object-satellite" />
        </div>
      </div>
    </div>
  );
}

