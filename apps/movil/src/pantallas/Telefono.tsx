import { useState } from "react";
import { Alert, View } from "react-native";
import { ErrorApi, llamarApi } from "../api/cliente";
import { Boton, Campo, Parrafo, Titulo } from "./comunes";

export function PantallaTelefono({ alEnviar }: { alEnviar: (telefono: string, codigoDesarrollo?: string) => void }) {
  const [telefono, setTelefono] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function pedirCodigo() {
    setEnviando(true);
    try {
      const r = await llamarApi<{ codigoDesarrollo?: string }>("/v1/auth/codigo", { cuerpo: { telefono } });
      alEnviar(telefono.replace(/\D/g, "").replace(/^506(?=\d{8}$)/, ""), r.codigoDesarrollo);
    } catch (e) {
      Alert.alert("No pudimos enviar el código", e instanceof ErrorApi ? e.message : "Revisa tu conexión.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View>
      <Titulo>Tu número de teléfono</Titulo>
      <Parrafo>Te enviaremos un código por SMS para confirmar que es tuyo.</Parrafo>
      <Campo etiqueta="Teléfono" keyboardType="phone-pad" placeholder="8000 0001" value={telefono} onChangeText={setTelefono} />
      <Boton texto={enviando ? "Enviando…" : "Enviar código"} deshabilitado={enviando || telefono.length < 8} alPresionar={pedirCodigo} />
    </View>
  );
}
