import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { SafeAreaView, StyleSheet } from "react-native";
import { PantallaBienvenida } from "./src/pantallas/Bienvenida";
import { PantallaCodigo } from "./src/pantallas/Codigo";
import { PantallaConsentimientos, type Consentimientos } from "./src/pantallas/Consentimientos";
import { PantallaEstado } from "./src/pantallas/Estado";
import { PantallaKyc } from "./src/pantallas/Kyc";
import { PantallaRegistro } from "./src/pantallas/Registro";
import { PantallaSolicitud } from "./src/pantallas/Solicitud";
import { PantallaTelefono } from "./src/pantallas/Telefono";

/**
 * Flujo lineal del MVP: teléfono → código (OTP) → [registro si es nuevo] → KYC → solicitud.
 * Pendiente (móvil): navegación con react-navigation, retomar sesión guardada al abrir la app
 * y cerrar sesión desde el perfil.
 */
type Paso =
  | { tipo: "bienvenida" }
  | { tipo: "telefono" }
  | { tipo: "codigo"; telefono: string; codigoDesarrollo?: string }
  | { tipo: "consentimientos"; telefono: string }
  | { tipo: "registro"; telefono: string; consentimientos: Consentimientos }
  | { tipo: "kyc" }
  | { tipo: "solicitud" }
  | { tipo: "estado"; estado: string };

export default function App() {
  const [paso, setPaso] = useState<Paso>({ tipo: "bienvenida" });

  return (
    <SafeAreaView style={estilos.contenedor}>
      <StatusBar style="dark" />
      {paso.tipo === "bienvenida" && <PantallaBienvenida alContinuar={() => setPaso({ tipo: "telefono" })} />}
      {paso.tipo === "telefono" && (
        <PantallaTelefono alEnviar={(telefono, codigoDesarrollo) => setPaso({ tipo: "codigo", telefono, codigoDesarrollo })} />
      )}
      {paso.tipo === "codigo" && (
        <PantallaCodigo
          telefono={paso.telefono}
          codigoDesarrollo={paso.codigoDesarrollo}
          alVerificar={(registrado) => setPaso(registrado ? { tipo: "solicitud" } : { tipo: "consentimientos", telefono: paso.telefono })}
        />
      )}
      {paso.tipo === "consentimientos" && (
        <PantallaConsentimientos alContinuar={(consentimientos) => setPaso({ tipo: "registro", telefono: paso.telefono, consentimientos })} />
      )}
      {paso.tipo === "registro" && (
        <PantallaRegistro telefono={paso.telefono} consentimientos={paso.consentimientos} alRegistrar={() => setPaso({ tipo: "kyc" })} />
      )}
      {paso.tipo === "kyc" && <PantallaKyc alTerminar={() => setPaso({ tipo: "solicitud" })} />}
      {paso.tipo === "solicitud" && <PantallaSolicitud alEnviar={(_id, estado) => setPaso({ tipo: "estado", estado })} />}
      {paso.tipo === "estado" && <PantallaEstado estado={paso.estado} />}
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({ contenedor: { flex: 1, backgroundColor: "#fff", padding: 20 } });
