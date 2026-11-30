import { z } from 'zod';

// Schema compartido entre el form (cliente) y el endpoint (server).
// Si cambia algo acá, se aplica en ambos lados sin drift.

// Zod 4 compila los objetos con `new Function` si puede. La CSP del sitio
// (deploy/marcorossi.caddy) prohíbe eval, así que lo apagamos antes de crear
// el schema: evita la prueba fallida en consola y el schema es chico.
z.config({ jitless: true });

export const contactSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'Tu nombre debe tener al menos 2 caracteres.')
    .max(120, 'Tu nombre no puede superar los 120 caracteres.'),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Ingresá un email válido (ej. tu@dominio.com).')
    .max(200, 'El email no puede superar los 200 caracteres.'),

  telefono: z
    .string()
    .trim()
    .max(30, 'El teléfono no puede superar los 30 caracteres.')
    .regex(/^[0-9+\-()\s]*$/, 'Solo se permiten números, espacios, +, -, ( y ).')
    .optional()
    .or(z.literal('')),

  mensaje: z
    .string()
    .trim()
    .min(10, 'Contame un poco más sobre tu caso (mínimo 10 caracteres).')
    .max(4000, 'Mantené el mensaje en menos de 4000 caracteres.'),

  // De dónde llegó (src/lib/atribucion.ts). Opcional; se valida corto y se descarta lo demás.
  atribucion: z
    .object({
      fuente: z.string().max(60).optional(),
      referrer: z.string().max(120).optional(),
      entrada: z.string().max(120).optional(),
      utm_source: z.string().max(60).optional(),
      utm_medium: z.string().max(60).optional(),
      utm_campaign: z.string().max(80).optional(),
    })
    .optional()
    .catch(undefined),

  // Honeypot: tiene que llegar vacío. Si viene con algo, es bot.
  // El input está oculto visualmente en el form.
  website: z.string().max(0).optional().or(z.literal('')),
});

export type ContactInput = z.infer<typeof contactSchema>;
