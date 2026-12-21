import Constants from "expo-constants";

const API_URL: string = (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? "http://localhost:3000";

export class ErrorApi extends Error {
  constructor(public readonly estado: number, public readonly cuerpo: unknown) {
    super(`Error ${estado}`);
  }
}

/**
 * Cliente HTTP mínimo. PROVISIONAL: se identifica con `x-cliente-id` (solo desarrollo).
 * Pendiente (móvil + backend): token de sesión tras OTP, guardado en expo-secure-store.
 */
export async function llamarApi<T>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown; clienteId?: string } = {}): Promise<T> {
  const r = await fetch(`${API_URL}${ruta}`, {
    method: opciones.metodo ?? "POST",
    headers: {
      "content-type": "application/json",
      ...(opciones.clienteId ? { "x-cliente-id": opciones.clienteId } : {}),
    },
    body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
  });
  const texto = await r.text();
  const datos = texto ? JSON.parse(texto) : undefined;
  if (!r.ok) throw new ErrorApi(r.status, datos);
  return datos as T;
}
