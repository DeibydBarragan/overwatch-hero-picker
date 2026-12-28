import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";
import { Check, Search, X } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import { heroes, roleNames } from "../data";
import { roles, type Role, type Hero } from "../types";
export function RoleIcon({ role }: { role: Role }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      {role === "tank" ? (
        <path d="M12 1 22 5v6q0 7-10 12Q2 18 2 11V5z" />
      ) : role === "damage" ? (
        <path d="M2 8l2.5-6L7 8v11H2zm7.5 0L12 2l2.5 6v11h-5zM17 8l2.5-6L22 8v11h-5zM2 20h5v2H2zm7.5 0h5v2h-5zm7.5 0h5v2h-5z" />
      ) : (
        <path d="M8 2h8v6h6v8h-6v6H8v-6H2V8h6z" />
      )}
    </svg>
  );
}
export function Avatar({ id }: { id: string }) {
  return (
    <img
      className="avatar"
      loading="lazy"
      alt=""
      src={"/heroes/" + id + ".png"}
    />
  );
}
export function Hint({
  text,
  children,
}: {
  text: string;
  children: ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={6} className="tip">
          {text}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open onOpenChange={(o) => !o && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal panel" aria-describedby={undefined}>
          <div className="heading">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button size="icon" variant="ghost" aria-label="Cerrar">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <div className="modalbody">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Roles({ role, set }: { role: Role; set: (r: Role) => void }) {
  return (
    <div className="segments">
      {roles.map((r) => (
        <button key={r} aria-pressed={role === r} onClick={() => set(r)}>
          <RoleIcon role={r} />
          {roleNames[r]}
        </button>
      ))}
    </div>
  );
}
export function SearchBox({
  value,
  set,
  placeholder = "Buscar héroe",
}: {
  value: string;
  set: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
export function Gallery({
  role,
  onPick,
  selected = [],
  disabled = [],
  grouped = false,
}: {
  role?: Role;
  onPick: (h: Hero) => void;
  selected?: string[];
  disabled?: string[];
  grouped?: boolean;
}) {
  const [q, search] = useState("");
  const found = heroes.filter(
    (h) =>
      (!role || h.role === role) && normalize(h.name).includes(normalize(q)),
  );
  return (
    <>
      <SearchBox value={q} set={search} />
      {!found.length && <p>Sin resultados</p>}
      {roles.map((r) => {
        const list = found.filter((h) => h.role === r);
        return list.length ? (
          <div className="group-list" key={r}>
            {(!role || grouped) && (
              <h3>
                <RoleIcon role={r} />
                {roleNames[r]}
              </h3>
            )}
            <div className="gallery">
              {list.map((h) => (
                <button
                  key={h.id}
                  disabled={disabled.includes(h.id)}
                  onClick={() => onPick(h)}
                  aria-pressed={selected.includes(h.id)}
                >
                  <Avatar id={h.id} />
                  {h.name}
                  {selected.includes(h.id) && <Check size={16} />}
                </button>
              ))}
            </div>
          </div>
        ) : null;
      })}
    </>
  );
}
export function Toggle({
  on,
  change,
  label,
}: {
  on: boolean;
  change: () => void;
  label: string;
}) {
  return (
    <button className="toggle" role="switch" aria-checked={on} onClick={change}>
      {label}
      <i />
    </button>
  );
}
