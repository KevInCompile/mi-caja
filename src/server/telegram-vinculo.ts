import { prisma } from "@/lib/db";
import { codigoVigente } from "@/lib/telegram";
import { checkRateLimit, LIMITES } from "@/lib/rate-limit";

export type VinculoActivo = { id: string; tiendaId: string; userId: string };

/**
 * Vínculo Telegram usable: chat ligado, fila activa y usuario aún activo
 * en la tienda. Un usuario desactivado no puede seguir mandando fotos.
 */
export async function vinculoDelChat(
  chatId: string,
): Promise<VinculoActivo | null> {
  return prisma.telegramVinculo.findFirst({
    where: {
      chatId,
      activo: true,
      vinculadoAt: { not: null },
      user: { activo: true },
    },
    select: { id: true, tiendaId: true, userId: true },
  });
}

/**
 * Consume un código de vinculación y liga el chat.
 * Rate-limited por `chatId` para frenar fuerza bruta de códigos.
 */
export async function vincularChat(
  chatId: string,
  codigo: string,
): Promise<string> {
  const limite = checkRateLimit(
    `vincular:${chatId}`,
    LIMITES.vincularChat.max,
    LIMITES.vincularChat.windowMs,
  );
  if (!limite.ok) {
    return `Demasiados intentos. Espere ${limite.retryAfterSec} segundos e intente de nuevo.`;
  }

  const yaVinculado = await vinculoDelChat(chatId);
  if (yaVinculado) return "Este chat ya estaba vinculado. Envíeme una foto.";

  const candidato = await prisma.telegramVinculo.findFirst({
    where: { codigo, chatId: null },
    select: { id: true, codigoExpiraAt: true, user: { select: { activo: true } } },
  });
  if (
    !candidato ||
    !candidato.user.activo ||
    !codigoVigente(candidato.codigoExpiraAt, new Date())
  ) {
    return "Ese código no sirve o ya venció. Genere uno nuevo en Configuración.";
  }

  await prisma.telegramVinculo.update({
    where: { id: candidato.id },
    data: {
      chatId,
      codigo: null,
      codigoExpiraAt: null,
      vinculadoAt: new Date(),
    },
  });

  return "Listo, este chat quedó vinculado. Envíeme la foto del día y le propongo los registros.";
}

/**
 * Apaga todos los vínculos Telegram activos de un usuario (p. ej. al
 * desactivarlo desde Usuarios). Sin esto el bot seguiría aceptando fotos
 * con el JWT/chat viejo aunque la cuenta ya no esté activa.
 */
export async function revocarVinculosTelegramDeUsuario(
  userId: string,
): Promise<number> {
  const { count } = await prisma.telegramVinculo.updateMany({
    where: { userId, activo: true },
    data: { activo: false },
  });
  return count;
}
