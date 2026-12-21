import { View } from "react-native";
import { Boton, Parrafo, Titulo } from "./comunes";

export function PantallaBienvenida({ alContinuar }: { alContinuar: () => void }) {
  return (
    <View>
      <Titulo>Credit Smart</Titulo>
      <Parrafo>Crédito rápido y transparente, desde tu teléfono.</Parrafo>
      <Parrafo>Versión de prueba: no ingreses datos reales.</Parrafo>
      <Boton texto="Empezar" alPresionar={alContinuar} />
    </View>
  );
}
