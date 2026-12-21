import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

const API_URL: string = (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? "http://localhost:3000";
const CLAVE_TOKEN = "credit_smart_sesion";

export class ErrorApi extends Error {
  constructor(public readonly estado: number, public readonly cuerpo: { error?: string; mensaje?: string } | undefined) {
    super(cuerpo?.mensaje ?? `Error ${estado}`);
  }
}

// El token de sesión (obtenido con OTP) vive en el almacenamiento seguro del sistema.
export const guardarToken = (token: string) => SecureStore.setItemAsync(CLAVE_TOKEN, token);
export const leerToken = () => SecureStore.getItemAsync(CLAVE_TOKEN);
export const borrarToken = () => SecureStore.deleteItemAsync(CLAVE_TOKEN);

export async function llamarApi<T>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown } = {}): Promise<T> {
  const token = await leerToken();
  const r = await fetch(`${API_URL}${ruta}`, {
    method: opciones.metodo ?? "POST",
    headers: {
      ...(opciones.cuerpo === undefined ? {} : { "content-type": "application/json" }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
  });
  const texto = await r.text();
  const datos = texto ? JSON.parse(texto) : undefined;
  if (r.status === 401) await borrarToken(); // sesión vencida: volver a pedir código
  if (!r.ok) throw new ErrorApi(r.status, datos);
  return datos as T;
}
