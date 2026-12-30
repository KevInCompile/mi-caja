"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function ContrasenaActualizada() {
  const router = useRouter();

  useEffect(() => {
    toast.success("Contraseña actualizada");
    router.replace("/configuracion");
  }, [router]);

  return null;
}
