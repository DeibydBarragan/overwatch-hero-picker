import { Toggle } from "./common";
import type { Preferences } from "../types";

export function MasteryControls({
  p,
  update,
}: {
  p: Preferences;
  update: (v: Partial<Preferences>) => void;
}) {
  return (
    <div className="mastery-controls col-span-full">
      <Toggle
        label="Priorizar mis héroes más dominados"
        on={p.priority}
        change={() => update({ priority: !p.priority })}
      />
      <label>
        Influencia
        <input
          type="range"
          aria-label="Influencia del dominio"
          aria-valuetext={p.influence + " %"}
          disabled={!p.priority}
          max={40}
          value={p.influence}
          onChange={(e) => update({ influence: +e.target.value })}
        />
        <b>{p.influence}%</b>
      </label>
    </div>
  );
}
