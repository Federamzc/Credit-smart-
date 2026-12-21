import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps } from "react-native";

export const Titulo = ({ children }: { children: ReactNode }) => <Text style={e.titulo}>{children}</Text>;
export const Parrafo = ({ children }: { children: ReactNode }) => <Text style={e.parrafo}>{children}</Text>;

export function Boton({ texto, alPresionar, deshabilitado }: { texto: string; alPresionar: () => void; deshabilitado?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={alPresionar} disabled={deshabilitado} style={[e.boton, deshabilitado && e.botonOff]}>
      <Text style={e.botonTexto}>{texto}</Text>
    </Pressable>
  );
}

export function Campo(props: TextInputProps & { etiqueta: string }) {
  return (
    <>
      <Text style={e.etiqueta}>{props.etiqueta}</Text>
      <TextInput {...props} style={e.campo} accessibilityLabel={props.etiqueta} />
    </>
  );
}

const e = StyleSheet.create({
  titulo: { fontSize: 24, fontWeight: "700", marginVertical: 16 },
  parrafo: { fontSize: 16, color: "#333", marginBottom: 12, lineHeight: 22 },
  etiqueta: { fontSize: 14, color: "#555", marginTop: 12 },
  campo: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, fontSize: 16 },
  boton: { backgroundColor: "#0b6e4f", padding: 16, borderRadius: 10, marginTop: 24, alignItems: "center" },
  botonOff: { opacity: 0.4 },
  botonTexto: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
