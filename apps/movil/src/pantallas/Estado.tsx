import { View } from "react-native";
import { Parrafo, Titulo } from "./comunes";

const MENSAJES: Record<string, string> = {
  aprobada: "¡Tu crédito fue aprobado! Te avisaremos cuando el dinero esté en tu cuenta.",
  revision_manual: "Estamos revisando tu solicitud. Te responderemos pronto.",
  rechazada: "Por ahora no podemos aprobar tu solicitud. Puedes intentarlo de nuevo más adelante.",
};

export function PantallaEstado({ estado }: { estado: string }) {
  return (
    <View>
      <Titulo>Estado de tu solicitud</Titulo>
      <Parrafo>{MENSAJES[estado] ?? `Estado: ${estado}`}</Parrafo>
    </View>
  );
}
