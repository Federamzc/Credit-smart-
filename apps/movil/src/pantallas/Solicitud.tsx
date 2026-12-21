import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { llamarApi } from "../api/cliente";
import { Boton, Campo, Parrafo, Titulo } from "./comunes";

const PLAZOS = [15, 30, 60, 90];

export function PantallaSolicitud({ clienteId, alEnviar }: { clienteId: string; alEnviar: (id: string, estado: string) => void }) {
  const [monto, setMonto] = useState("50000");
  const [plazo, setPlazo] = useState(30);

  async function enviar() {
    try {
      const r = await llamarApi<{ solicitudId: string; estado: string }>("/v1/solicitudes", {
        clienteId,
        cuerpo: { montoColones: Number(monto), plazoDias: plazo, proposito: "capital_trabajo" },
      });
      alEnviar(r.solicitudId, r.estado);
    } catch {
      Alert.alert("No se pudo enviar la solicitud", "Intenta de nuevo más tarde.");
    }
  }

  return (
    <View>
      <Titulo>Solicita tu crédito</Titulo>
      <Campo etiqueta="Monto (₡)" keyboardType="number-pad" value={monto} onChangeText={setMonto} />
      <Parrafo>Plazo</Parrafo>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {PLAZOS.map((p) => (
          <Pressable key={p} onPress={() => setPlazo(p)} style={{ padding: 10, borderRadius: 8, borderWidth: 1, borderColor: p === plazo ? "#0b6e4f" : "#ccc" }}>
            <Text>{p} días</Text>
          </Pressable>
        ))}
      </View>
      <Boton texto="Enviar solicitud" alPresionar={enviar} />
    </View>
  );
}
