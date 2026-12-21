import { useState } from "react";
import { ScrollView, Switch, Text, View } from "react-native";
import { Boton, Parrafo, Titulo } from "./comunes";

/** Versión del texto legal mostrado. Cumplimiento la actualiza cuando cambie el texto. */
export const VERSION_TEXTOS = "borrador-2026-12";

export type Consentimientos = {
  terminos_condiciones: boolean;
  politica_privacidad: boolean;
  datos_dispositivo: boolean;
  ubicacion_aproximada: boolean;
};

const OPCIONES: { clave: keyof Consentimientos; titulo: string; detalle: string; obligatorio: boolean }[] = [
  { clave: "terminos_condiciones", titulo: "Términos y condiciones", detalle: "Acepto los términos del servicio.", obligatorio: true },
  { clave: "politica_privacidad", titulo: "Política de privacidad", detalle: "Entiendo cómo se tratan mis datos personales.", obligatorio: true },
  {
    clave: "datos_dispositivo",
    titulo: "Tipo de teléfono",
    detalle: "Autorizo leer la marca, modelo y sistema operativo de mi teléfono para evaluar mi solicitud. Opcional y revocable.",
    obligatorio: false,
  },
  {
    clave: "ubicacion_aproximada",
    titulo: "Ubicación aproximada",
    detalle: "Autorizo usar mi ubicación aproximada (cerca de 1 km, nunca exacta) al momento de solicitar. Opcional y revocable.",
    obligatorio: false,
  },
];

export function PantallaConsentimientos({ alContinuar }: { alContinuar: (c: Consentimientos) => void }) {
  // Todo inicia desactivado: el consentimiento debe ser una acción explícita del cliente.
  const [valores, setValores] = useState<Consentimientos>({
    terminos_condiciones: false,
    politica_privacidad: false,
    datos_dispositivo: false,
    ubicacion_aproximada: false,
  });
  const listo = valores.terminos_condiciones && valores.politica_privacidad;

  return (
    <ScrollView>
      <Titulo>Tus autorizaciones</Titulo>
      <Parrafo>Puedes cambiar las opcionales cuando quieras desde tu perfil.</Parrafo>
      {OPCIONES.map((o) => (
        <View key={o.clave} style={{ flexDirection: "row", alignItems: "center", marginVertical: 10 }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ fontWeight: "600" }}>{o.titulo}{o.obligatorio ? " *" : " (opcional)"}</Text>
            <Text style={{ color: "#555" }}>{o.detalle}</Text>
          </View>
          <Switch
            accessibilityLabel={o.titulo}
            value={valores[o.clave]}
            onValueChange={(v) => setValores((a) => ({ ...a, [o.clave]: v }))}
          />
        </View>
      ))}
      <Boton texto="Continuar" deshabilitado={!listo} alPresionar={() => alContinuar(valores)} />
    </ScrollView>
  );
}
