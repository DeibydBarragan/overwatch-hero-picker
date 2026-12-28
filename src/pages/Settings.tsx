import { MasteryControls } from "../components/MasteryControls";
import { useState } from "react";
import { Download, Upload, SlidersHorizontal, Database } from "lucide-react";
import { defaults, sources } from "../data";
import { Roles } from "../components/common";
import { Button } from "../components/ui/button";
import type { SettingsProps } from "./Favorites";
import { parseSettings } from "../store/state";
import type { Weights } from "../types";
export function Settings({ p, update }: SettingsProps) {
  const [message, say] = useState("");
  const { role, format } = p,
    w = p.weights[role][format];
  function weights(values: Weights) {
    update({
      weights: {
        ...p.weights,
        [role]: { ...p.weights[role], [format]: values },
      },
    });
  }
  return (
    <div className="secondary">
      <section className="panel form">
        <h2>
          <SlidersHorizontal />
          Configuración
        </h2>
        <Roles role={role} set={(role) => update({ role })} />
        <div className="segments">
          {([5, 6] as const).map((f) => (
            <button
              key={f}
              aria-pressed={f === format}
              onClick={() => update({ format: f })}
            >
              {f}v{f}
            </button>
          ))}
        </div>
        <h3>Pesos de la recomendación</h3>
        <p>
          Los pesos se ajustan proporcionalmente entre los factores conocidos.
          Usa cero para desactivar uno.
        </p>
        {["Counters", "Mapa", "Sinergia"].map((name, i) => (
          <label key={name} title={"Peso relativo " + w[i]}>
            {name}
            <input
              type="range"
              aria-label={name}
              value={w[i]}
              onChange={(e) => {
                const next: Weights = [...w];
                next[i] = +e.target.value;
                weights(next);
              }}
            />
            <b>
              {Math.round((100 * w[i]) / (w.reduce((a, b) => a + b) || 1))}%
            </b>
          </label>
        ))}
        {!w.some(Boolean) && <p>Los tres factores están desactivados.</p>}
        <Button onClick={() => weights(defaults[role][format])}>
          Restaurar pesos predeterminados
        </Button>
        <MasteryControls p={p} update={update} />
        <p>
          Ante una amenaza extrema, la influencia se limita al 8 %. Sin factores
          activos, se usa solo el dominio si tiene peso.
        </p>
        <h3>Preferencias locales</h3>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <a
              download="ow-preferencias.json"
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(p, null, 2))
              }
            >
              <Download />
              Exportar JSON
            </a>
          </Button>
          <Button onClick={() => document.getElementById("import")?.click()}>
            <Upload />
            Importar JSON
          </Button>
          <input
            id="import"
            type="file"
            hidden
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                update(parseSettings(await file.text()));
                say("Preferencias importadas.");
              } catch {
                say("Archivo inválido. Se conservaron tus preferencias.");
              }
            }}
          />
        </div>
        <span role="status">{message}</span>
      </section>
      <section className="panel form sources">
        <h2>
          <Database />
          Datos y fuentes
        </h2>
        <h3>{sources.season}</h3>
        <p>Actualización del {sources.displayDate}</p>
        <h4>Evaluaciones tácticas</h4>
        <p>
          La compatibilidad de 0 a 100 resume rasgos, habilidades, estilos y
          terreno. Los cruces son estimaciones explicables. El resultado no
          representa una probabilidad de victoria.
        </p>
        <a href={sources.heroes}>Blizzard · Héroes y habilidades</a>
        <a href={sources.patch}>Blizzard · Notas de actualización</a>
        <a href={sources.community}>Counterwatch · Referencia comunitaria</a>
        <a href={sources.maps}>OverFast · Mapas e imágenes</a>
        <h4>Estadísticas verificadas</h4>
        <p>
          Se usa como referencia para 5v5 la cola competitiva por roles de PC en
          América, todos los rangos. El ajuste por mapa es de hasta cuatro
          puntos. No hay muestra separada verificada para 6v6.
        </p>
        <a href={sources.rates}>Blizzard · Estadísticas de héroes</a>
        <h4>Información insuficiente</h4>
        <p>
          Una raya indica que falta información. La confianza estima la
          cobertura de los equipos y del mapa, el formato y la vigencia de las
          fuentes. Los desconocidos no se sustituyen por héroes supuestos.
        </p>
        <p>
          Proyecto independiente de fans. Overwatch y su material gráfico
          pertenecen a Blizzard Entertainment.
        </p>
      </section>
    </div>
  );
}
