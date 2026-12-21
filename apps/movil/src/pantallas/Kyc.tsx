import { useState } from "react";
import { View } from "react-native";
import { llamarApi } from "../api/cliente";
import { Boton, Parrafo, Titulo } from "./comunes";

/**
 * Pendiente (móvil): captura de documento y prueba de vida con el SDK del proveedor KYC elegido.
 * Por ahora dispara la verificación simulada del backend.
 */
export function PantallaKyc({ clienteId, alTerminar }: { clienteId: string; alTerminar: () => void }) {
  const [estado, setEstado] = useState<string | null>(null);
  return (
    <View>
      <Titulo>Verifica tu identidad</Titulo>
      <Parrafo>Necesitamos confirmar que eres tú. (En esta versión la verificación es simulada.)</Parrafo>
      {estado && <Parrafo>Resultado: {estado}</Parrafo>}
      {!estado ? (
        <Boton
          texto="Verificar"
          alPresionar={async () => setEstado((await llamarApi<{ estado: string }>("/v1/kyc", { clienteId })).estado)}
        />
      ) : (
        <Boton texto="Continuar" alPresionar={alTerminar} />
      )}
    </View>
  );
}
