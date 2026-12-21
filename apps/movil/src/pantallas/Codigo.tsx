import { useState } from "react";
import { Alert, View } from "react-native";
import { ErrorApi, guardarToken, llamarApi } from "../api/cliente";
import { Boton, Campo, Parrafo, Titulo } from "./comunes";

export function PantallaCodigo({
  telefono,
  codigoDesarrollo,
  alVerificar,
}: {
  telefono: string;
  codigoDesarrollo?: string;
  alVerificar: (registrado: boolean) => void;
}) {
  const [codigo, setCodigo] = useState(codigoDesarrollo ?? "");

  async function verificar() {
    try {
      const r = await llamarApi<{ token: string; registrado: boolean }>("/v1/auth/verificar", { cuerpo: { telefono, codigo } });
      await guardarToken(r.token);
      alVerificar(r.registrado);
    } catch (e) {
      Alert.alert("Código incorrecto", e instanceof ErrorApi ? e.message : "Intenta de nuevo.");
    }
  }

  return (
    <View>
      <Titulo>Ingresa el código</Titulo>
      <Parrafo>Lo enviamos al {telefono.replace(/(\d{4})(\d{4})/, "$1 $2")}. Vence en 5 minutos.</Parrafo>
      {codigoDesarrollo && <Parrafo>(Modo desarrollo: código rellenado automáticamente.)</Parrafo>}
      <Campo etiqueta="Código" keyboardType="number-pad" maxLength={6} textContentType="oneTimeCode" value={codigo} onChangeText={setCodigo} />
      <Boton texto="Verificar" deshabilitado={codigo.length !== 6} alPresionar={verificar} />
    </View>
  );
}
