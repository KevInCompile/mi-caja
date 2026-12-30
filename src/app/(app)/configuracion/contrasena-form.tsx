"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  cambiarContrasenaAction,
  type ContrasenaState,
} from "@/server/actions/contrasena";

const INITIAL: ContrasenaState = { ok: true, ts: 0 };

const CAMPOS = [
  { name: "actual", label: "Contraseña actual", autoComplete: "current-password" },
  { name: "nueva", label: "Nueva contraseña", autoComplete: "new-password", ayuda: "Mínimo 8 caracteres y máximo 72 bytes." },
  { name: "confirmacion", label: "Confirmar nueva contraseña", autoComplete: "new-password" },
];

export function ContrasenaForm() {
  const [state, action, pending] = useActionState(cambiarContrasenaAction, INITIAL);
  const formRef = useRef<HTMLFormElement>(null);
  const lastTs = useRef(0);

  useEffect(() => {
    if (!state.ts || state.ts === lastTs.current) return;
    lastTs.current = state.ts;
    if (state.ok) {
      formRef.current?.reset();
    } else if (state.field) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${state.field}"]`)?.focus();
    }
  }, [state]);

  return (
    <form
      ref={formRef}
      action={action}
      // React vacía el formulario al terminar un `action`, también si falló:
      // así un error no obliga a escribir las tres contraseñas otra vez.
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        startTransition(() => action(datos));
      }}
      noValidate
      className="space-y-4"
    >
      {CAMPOS.map(({ name, label, autoComplete, ayuda }) => {
        const id = `contrasena-${name}`;
        const error = state.field === name ? state.error : undefined;
        const descripcion = error ?? ayuda;
        return (
          <div key={name} className="max-w-sm space-y-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
              id={id}
              name={name}
              type="password"
              autoComplete={autoComplete}
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={descripcion ? `${id}-descripcion` : undefined}
            />
            {descripcion && (
              <p
                key={error ? state.ts : "ayuda"}
                id={`${id}-descripcion`}
                role={error ? "alert" : undefined}
                className={error ? "text-sm text-destructive" : "text-xs text-muted-foreground"}
              >
                {descripcion}
              </p>
            )}
          </div>
        );
      })}

      {state.error && !state.field && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Cambiando…" : "Cambiar contraseña"}
      </Button>
    </form>
  );
}
