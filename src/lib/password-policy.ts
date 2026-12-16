import { z } from "zod";

export const ADMIN_PASSWORD_MIN_LENGTH = 8;
export const ADMIN_PASSWORD_MAX_LENGTH = 128;
export const adminPasswordSchema = z.string()
  .min(ADMIN_PASSWORD_MIN_LENGTH, "La contraseña debe tener al menos 8 caracteres.")
  .max(ADMIN_PASSWORD_MAX_LENGTH, "La contraseña puede tener hasta 128 caracteres.");
