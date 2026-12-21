/**
 * Envío de SMS. En esta fase solo existe el proveedor simulado, que NO envía nada.
 * Pendiente (backend + cumplimiento): elegir proveedor real (operadores en CR) — su activación
 * en producción requiere aprobación de FEDE.
 */
export interface ProveedorSms {
  enviarCodigo(telefono: string, codigo: string): Promise<void>;
}

export class ProveedorSmsSimulado implements ProveedorSms {
  async enviarCodigo(): Promise<void> {
    // Intencionalmente vacío: nunca registrar el código en logs.
  }
}

/**
 * Rango de teléfonos ficticios (8000-0000 a 8000-9999) que usa `datos/sinteticos`.
 * Con el proveedor simulado en producción, SOLO estos números pueden iniciar sesión,
 * lo que impide que personas reales entren con sus datos a un despliegue de prueba.
 */
export const esTelefonoDePrueba = (telefono: string) => /^8000\d{4}$/.test(telefono);
