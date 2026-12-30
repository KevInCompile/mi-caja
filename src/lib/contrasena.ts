export const MAX_BYTES_BCRYPT = 72;

export const MENSAJE_CONTRASENA_LARGA =
  "La contraseña no puede superar 72 bytes.";

export function contrasenaExcedeBcrypt(password: string): boolean {
  return Buffer.byteLength(password, "utf8") > MAX_BYTES_BCRYPT;
}
