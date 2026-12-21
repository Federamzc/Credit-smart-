import * as Device from "expo-device";
import * as Location from "expo-location";
import { Platform } from "react-native";

/**
 * Captura de señales alternativas. SOLO se llama si el cliente otorgó el consentimiento
 * correspondiente (ver PantallaConsentimientos). Nunca en segundo plano.
 */

export function leerTipoTelefono() {
  return {
    sistemaOperativo: Platform.OS === "android" ? "android" : Platform.OS === "ios" ? "ios" : "otro",
    versionSistema: Device.osVersion ?? undefined,
    marca: Device.brand ?? undefined,
    modelo: Device.modelName ?? undefined,
  } as const;
}

const redondear = (v: number) => Math.round(v * 100) / 100; // ~1 km, igual que @credito/compartido

/** Ubicación aproximada: precisión baja del sistema + redondeo en el dispositivo antes de enviar. */
export async function leerUbicacionAproximada(): Promise<{ latitud: number; longitud: number } | null> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest });
  return { latitud: redondear(pos.coords.latitude), longitud: redondear(pos.coords.longitude) };
}
