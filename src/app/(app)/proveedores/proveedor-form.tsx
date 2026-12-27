"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus } from "lucide-react";
import {
  crearProveedorAction,
  type ProveedorState,
} from "@/server/actions/proveedores";

const INITIAL: ProveedorState = { ok: true, ts: 0 };

export function ProveedorForm({
  onClose,
  onSuccess,
}: {
  onClose?: () => void;
  onSuccess?: () => void;
}) {
  const [state, action, pending] = useActionState(crearProveedorAction, INITIAL);
  const lastTs = useRef(0);

  useEffect(() => {
    if (state.ts && state.ts !== lastTs.current) {
      lastTs.current = state.ts;
      if (state.error) {
        toast.error(state.error);
      } else if (state.ok) {
        toast.success("Proveedor creado");
        onSuccess?.();
        onClose?.();
      }
    }
  }, [state, onSuccess, onClose]);

  return (
    <form action={action} className="flex gap-2">
      <div className="flex-1 space-y-1">
        <Label htmlFor="nombre" className="sr-only">Nombre</Label>
        <Input id="nombre" name="nombre" required placeholder="Nombre del proveedor" />
      </div>
      <Button type="submit" disabled={pending}>
        <Plus className="size-4" />
        {pending ? "Creando…" : "Crear"}
      </Button>
    </form>
  );
}
