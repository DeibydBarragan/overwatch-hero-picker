import { useEffect, useRef, useState } from "react";
import { ImageUp, LoaderCircle } from "lucide-react";
import { Button } from "./ui/button";

type Props = {
  /** Lee la captura, actualiza la partida y devuelve un resumen. */
  scan: (file: Blob) => Promise<string>;
};

function imageFrom(items: DataTransferItemList | undefined) {
  for (const item of Array.from(items ?? []))
    if (item.kind === "file" && item.type.startsWith("image/"))
      return item.getAsFile();
  return null;
}

export function ScreenImport({ scan }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const [failed, fail] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(scan);
  latest.current = scan;
  const running = useRef(false);

  async function read(file: Blob) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    fail(false);
    say("Leyendo captura. La primera vez tarda unos segundos.");
    try {
      say(await latest.current(file));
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
    };
  }, []);

  return (
    <div className="col-span-full">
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
      <Button
        className="w-full"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? <LoaderCircle className="animate-spin" /> : <ImageUp />}
        Leer captura
      </Button>
      <p className="mt-2 text-xs text-muted">
        Pega con Ctrl+V o arrastra la imagen de la tabla (Tab) o de la selección
        de héroe. Se procesa en este equipo.
      </p>
      <div role="status" className={failed ? "text-red-400" : "text-accent"}>
        {message}
      </div>
    </div>
  );
}
