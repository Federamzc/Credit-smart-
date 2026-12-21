import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { SafeAreaView, StyleSheet } from "react-native";
import { PantallaBienvenida } from "./src/pantallas/Bienvenida";
import { PantallaConsentimientos, type Consentimientos } from "./src/pantallas/Consentimientos";
import { PantallaEstado } from "./src/pantallas/Estado";
import { PantallaKyc } from "./src/pantallas/Kyc";
import { PantallaRegistro } from "./src/pantallas/Registro";
import { PantallaSolicitud } from "./src/pantallas/Solicitud";

/**
 * Flujo lineal del MVP. Pendiente (móvil): navegación con react-navigation,
 * sesión persistente con OTP y manejo de errores de red.
 */
type Paso =
  | { tipo: "bienvenida" }
  | { tipo: "consentimientos" }
  | { tipo: "registro"; consentimientos: Consentimientos }
  | { tipo: "kyc"; clienteId: string }
  | { tipo: "solicitud"; clienteId: string }
  | { tipo: "estado"; clienteId: string; solicitudId: string; estado: string };

export default function App() {
  const [paso, setPaso] = useState<Paso>({ tipo: "bienvenida" });

  return (
    <SafeAreaView style={estilos.contenedor}>
      <StatusBar style="dark" />
      {paso.tipo === "bienvenida" && <PantallaBienvenida alContinuar={() => setPaso({ tipo: "consentimientos" })} />}
      {paso.tipo === "consentimientos" && (
        <PantallaConsentimientos alContinuar={(consentimientos) => setPaso({ tipo: "registro", consentimientos })} />
      )}
      {paso.tipo === "registro" && (
        <PantallaRegistro consentimientos={paso.consentimientos} alRegistrar={(clienteId) => setPaso({ tipo: "kyc", clienteId })} />
      )}
      {paso.tipo === "kyc" && <PantallaKyc clienteId={paso.clienteId} alTerminar={() => setPaso({ tipo: "solicitud", clienteId: paso.clienteId })} />}
      {paso.tipo === "solicitud" && (
        <PantallaSolicitud
          clienteId={paso.clienteId}
          alEnviar={(solicitudId, estado) => setPaso({ tipo: "estado", clienteId: paso.clienteId, solicitudId, estado })}
        />
      )}
      {paso.tipo === "estado" && <PantallaEstado estado={paso.estado} />}
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({ contenedor: { flex: 1, backgroundColor: "#fff", padding: 20 } });
