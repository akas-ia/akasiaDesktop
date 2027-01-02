import { useState } from "react";
import {
  defaults,
  palettes,
  sizes,
  saveCompanion,
  useCompanion,
} from "./companion";
import { RobotAvatar } from "./components/RobotAvatar";
export default function CompanionSettings() {
  const { prefs, system } = useCompanion();
  const [error, warn] = useState(false);
  const [active, hover] = useState(false);
  function change(part: Partial<typeof prefs>) {
    try {
      saveCompanion({ ...prefs, ...part });
      warn(false);
    } catch {
      warn(true);
    }
  }
  return (
    <section
      className="hcard companionSettings"
      aria-label="Personnalisation du compagnon"
    >
      <div
        className="petPreview"
        onPointerEnter={() => hover(true)}
        onPointerLeave={() => hover(false)}
      >
        <div style={{ width: prefs.size, height: prefs.size }}>
          <RobotAvatar active={active} />
        </div>
      </div>
      <div className="petOptions">
        <div className="hline">
          <h3>Mon compagnon</h3>
          <button onClick={() => change(defaults)}>Réinitialiser</button>
        </div>
        <div className="prefRow" role="group" aria-label="Taille du robot">
          <small>Taille</small>
          {sizes.map((size, i) => (
            <button
              key={size}
              aria-pressed={size === prefs.size}
              onClick={() => change({ size })}
            >
              {["Mini", "Compact", "Grand"][i]}
            </button>
          ))}
        </div>
        <div className="prefRow" role="group" aria-label="Couleur du robot">
          <small>Couleur</small>
          {palettes.map((color, i) => (
            <button
              key={i}
              title={color.name}
              aria-label={color.name}
              aria-pressed={prefs.palette === i}
              className="swatch"
              style={{ background: color.body }}
              onClick={() => change({ palette: i })}
            />
          ))}
          <small>{palettes[prefs.palette].name}</small>
        </div>
        <label>
          <input
            type="checkbox"
            checked={system || prefs.still}
            disabled={system}
            onChange={(e) => change({ still: e.target.checked })}
          />{" "}
          Robot immobile{system ? " · préférence système" : ""}
        </label>
        {error && (
          <p role="alert">Impossible d’enregistrer la personnalisation.</p>
        )}
      </div>
    </section>
  );
}
