import { useEffect, useRef, useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  ImageUp,
  LoaderCircle,
  Monitor,
} from "lucide-react";
import type { Progress } from "../engine/recognize";
import { Button } from "./ui/button";

type Props = {
  /**
   * Lee la captura, actualiza la partida y devuelve un resumen.
   * Con `auto` no cambia nada si la captura no muestra una partida.
   */
  scan: (
    file: Blob,
    auto?: boolean,
    onProgress?: (progress: Progress) => void,
  ) => Promise<string>;
};

const WATCH_MS = 2500;
const MAX_WIDTH = 1920;

function imageFrom(items: DataTransferItemList | undefined) {
  for (const item of Array.from(items ?? []))
    if (item.kind === "file" && item.type.startsWith("image/"))
      return item.getAsFile();
  return null;
}

/** Pide al usuario una pantalla o ventana y devuelve el vídeo ya en marcha. */
async function share() {
  if (!navigator.mediaDevices?.getDisplayMedia)
    throw Error("Este navegador no puede capturar la pantalla");
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true,
    audio: false,
  });
  const video = document.createElement("video");
  video.muted = true;
  video.srcObject = stream;
  await video.play();
  // El primer cuadro puede salir vacío.
  await new Promise((done) => setTimeout(done, 400));
  return { stream, video };
}

function frame(video: HTMLVideoElement): Promise<Blob> {
  const k = Math.min(1, MAX_WIDTH / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * k);
  canvas.height = Math.round(video.videoHeight * k);
  canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) =>
    canvas.toBlob(
      (blob) =>
        blob ? done(blob) : fail(Error("No se pudo copiar la imagen")),
      "image/png",
    ),
  );
}

const reason = (error: unknown) =>
  error instanceof DOMException && error.name === "NotAllowedError"
    ? "Cancelaste la captura."
    : "No se pudo capturar la pantalla" +
      (error instanceof Error && error.message ? ": " + error.message : ".");

function Bar({ label, value }: { label: string; value: [number, number] }) {
  const [done, total] = value;
  return (
    <div className="scan-bar">
      <span>{label}</span>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <i style={{ width: (total ? (done / total) * 100 : 0) + "%" }} />
      </div>
      <b>
        {done}/{total}
      </b>
    </div>
  );
}

function ProgressView({ progress }: { progress: Progress }) {
  if (progress.stage === "cargando")
    return (
      <div className="scan-progress" role="status">
        <div className="scan-detected">
          <LoaderCircle className="animate-spin" />
          Cargando el modelo local
        </div>
        <div className="scan-bar">
          <div role="progressbar" aria-label="Cargando el modelo">
            <i className="scan-wait" />
          </div>
        </div>
      </div>
    );
  return (
    <div className="scan-progress">
      <div className="scan-detected">
        <Check />
        {progress.layout === "tabla"
          ? "Tabla detectada"
          : "Selección de héroe detectada"}
      </div>
      <Bar label="Aliados" value={progress.allies} />
      {progress.enemies[1] > 0 && (
        <Bar label="Enemigos" value={progress.enemies} />
      )}
    </div>
  );
}

export function ScreenImport({ scan }: Props) {
  const [busy, setBusy] = useState(false);
  const [watching, setWatching] = useState(false);
  const [message, say] = useState("");
  const [failed, fail] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(scan);
  latest.current = scan;
  const running = useRef(false);
  const session = useRef<{ stream: MediaStream; timer?: number } | null>(null);

  async function read(file: Blob, auto = false) {
    if (running.current) return;
    running.current = true;
    if (!auto) {
      setProgress(null);
      setBusy(true);
      fail(false);
      say("");
    }
    try {
      const report = (next: Progress) => {
        // Al vigilar solo se muestra una tabla o selección completa.
        if (auto && (next.stage === "cargando" || next.allies[1] < 5)) return;
        setProgress(next);
      };
      const text = await latest.current(file, auto, report);
      if (text || !auto) say(text);
    } catch (error) {
      fail(true);
      say(
        "No se pudo leer la captura" +
          (error instanceof Error && error.message
            ? ": " + error.message
            : "."),
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  const run = useRef(read);
  run.current = read;

  function stop() {
    const s = session.current;
    session.current = null;
    if (s?.timer) window.clearInterval(s.timer);
    s?.stream.getTracks().forEach((t) => t.stop());
    setWatching(false);
  }

  /** Una sola captura de la pantalla o ventana que elijas. */
  async function capture() {
    fail(false);
    try {
      const { stream, video } = await share();
      try {
        await read(await frame(video));
      } finally {
        stream.getTracks().forEach((t) => t.stop());
      }
    } catch (error) {
      fail(true);
      say(reason(error));
    }
  }

  /** Revisa la pantalla cada pocos segundos y rellena la partida sola. */
  async function watch() {
    if (session.current) return stop();
    fail(false);
    try {
      const { stream, video } = await share();
      const timer = window.setInterval(() => {
        if (!running.current && video.videoWidth)
          void frame(video).then((blob) => run.current(blob, true));
      }, WATCH_MS);
      session.current = { stream, timer };
      stream.getVideoTracks()[0].addEventListener("ended", stop);
      setWatching(true);
      say(
        "Vigilando la pantalla. Abre la tabla (Tab) o la selección de héroe.",
      );
    } catch (error) {
      fail(true);
      say(reason(error));
    }
  }

  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const file = imageFrom(e.clipboardData?.items);
      if (!file) return;
      e.preventDefault();
      void run.current(file);
    };
    const over = (e: DragEvent) => {
      if (
        Array.from(e.dataTransfer?.items ?? []).some((i) =>
          i.type.startsWith("image/"),
        )
      )
        e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      const file = imageFrom(e.dataTransfer?.items);
      if (!file) return;
      e.preventDefault();
      void run.current(file);
    };
    window.addEventListener("paste", paste);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("paste", paste);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
      stop();
    };
  }, []);

  return (
    <div className="scan">
      <div className="field-label">Captura de pantalla</div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label="Elegir captura"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void read(file);
        }}
      />
      <div className="scan-buttons">
        <Button disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <LoaderCircle className="animate-spin" /> : <ImageUp />}
          <span className="long">Leer archivo</span>
          <span className="short">Archivo</span>
        </Button>
        <Button disabled={busy || watching} onClick={() => void capture()}>
          <Monitor />
          <span className="long">Capturar pantalla</span>
          <span className="short">Capturar</span>
        </Button>
        <Button aria-pressed={watching} onClick={() => void watch()}>
          {watching ? <EyeOff /> : <Eye />}
          <span className="long">
            {watching ? "Dejar de vigilar" : "Vigilar la pantalla"}
          </span>
          <span className="short">{watching ? "Parar" : "Vigilar"}</span>
        </Button>
      </div>
      <p className="scan-hint">
        Elige la ventana del juego. Funciona con el juego en ventana o en
        pantalla completa sin bordes. También puedes pegar con Ctrl+V o
        arrastrar una imagen. Todo se procesa en este equipo.
      </p>
      {progress && <ProgressView progress={progress} />}
      <div role="status" className={failed ? "text-red-400" : "text-accent"}>
        {message}
      </div>
    </div>
  );
}
