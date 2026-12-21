import { useState } from "react";
import { Alert, ScrollView } from "react-native";
import { llamarApi } from "../api/cliente";
import { leerTipoTelefono, leerUbicacionAproximada } from "../servicios/senales";
import { Boton, Campo, Titulo } from "./comunes";
import { VERSION_TEXTOS, type Consentimientos } from "./Consentimientos";

export function PantallaRegistro({
  telefono,
  consentimientos,
  alRegistrar,
}: {
  telefono: string; // ya verificado con OTP
  consentimientos: Consentimientos;
  alRegistrar: () => void;
}) {
  const [form, setForm] = useState({ identificacion: "", nombre: "", apellidos: "", fechaNacimiento: "" });
  const [enviando, setEnviando] = useState(false);
  const cambiar = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function registrar() {
    setEnviando(true);
    try {
      await llamarApi<{ clienteId: string }>("/v1/registro", {
        cuerpo: {
          tipoIdentificacion: "cedula_fisica",
          ...form,
          telefono,
          consentimientos: Object.entries(consentimientos).map(([tipo, otorgado]) => ({ tipo, otorgado, versionDocumento: VERSION_TEXTOS })),
        },
      });
      // Señales alternativas: solo con consentimiento explícito.
      if (consentimientos.datos_dispositivo) {
        await llamarApi("/v1/dispositivo", { cuerpo: leerTipoTelefono() });
      }
      if (consentimientos.ubicacion_aproximada) {
        const u = await leerUbicacionAproximada();
        if (u) await llamarApi("/v1/ubicacion", { cuerpo: u });
      }
      alRegistrar();
    } catch {
      Alert.alert("No pudimos registrarte", "Revisa tus datos e intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <ScrollView>
      <Titulo>Crea tu cuenta</Titulo>
      <Campo etiqueta="Cédula" keyboardType="number-pad" placeholder="1-0234-0567" value={form.identificacion} onChangeText={cambiar("identificacion")} />
      <Campo etiqueta="Nombre" value={form.nombre} onChangeText={cambiar("nombre")} />
      <Campo etiqueta="Apellidos" value={form.apellidos} onChangeText={cambiar("apellidos")} />
      <Campo etiqueta="Fecha de nacimiento" placeholder="AAAA-MM-DD" value={form.fechaNacimiento} onChangeText={cambiar("fechaNacimiento")} />
      <Boton texto={enviando ? "Enviando…" : "Registrarme"} deshabilitado={enviando} alPresionar={registrar} />
    </ScrollView>
  );
}
