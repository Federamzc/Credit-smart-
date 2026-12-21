/**
 * Genera clientes FICTICIOS para pruebas y demos. Nunca usar datos reales (CLAUDE.md).
 * Uso: npm run datos:sinteticos -- 20 > datos/sinteticos/clientes.json
 * Las cédulas tienen formato válido pero son aleatorias; los teléfonos usan el rango 8000-00xx.
 */
const NOMBRES = ["Ana", "Luis", "María", "José", "Sofía", "Carlos", "Valeria", "Diego", "Camila", "Andrés"];
const APELLIDOS = ["Prueba", "Ficticio", "Demo", "Ejemplo", "Sintético", "Muestra"];
const PROVINCIAS = [
  { provincia: "San José", latitud: 9.93, longitud: -84.08 },
  { provincia: "Alajuela", latitud: 10.02, longitud: -84.21 },
  { provincia: "Cartago", latitud: 9.86, longitud: -83.92 },
  { provincia: "Heredia", latitud: 10.0, longitud: -84.12 },
  { provincia: "Guanacaste", latitud: 10.63, longitud: -85.44 },
  { provincia: "Puntarenas", latitud: 9.98, longitud: -84.83 },
  { provincia: "Limón", latitud: 9.99, longitud: -83.03 },
];

let semilla = 42;
const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const elegir = <T>(xs: T[]): T => xs[Math.floor(azar() * xs.length)]!;

const cantidad = Number(process.argv[2] ?? 10);
const clientes = Array.from({ length: cantidad }, (_, i) => {
  const ubic = elegir(PROVINCIAS);
  const cedula = `${1 + Math.floor(azar() * 7)}${String(Math.floor(azar() * 1e8)).padStart(8, "0")}`;
  const anio = 1960 + Math.floor(azar() * 45);
  return {
    tipoIdentificacion: "cedula_fisica",
    identificacion: cedula,
    nombre: elegir(NOMBRES),
    apellidos: `${elegir(APELLIDOS)} ${elegir(APELLIDOS)}`,
    fechaNacimiento: `${anio}-0${1 + Math.floor(azar() * 9)}-1${Math.floor(azar() * 9)}`,
    telefono: `8000${String(i).padStart(4, "0")}`,
    sistemaOperativo: azar() < 0.8 ? "android" : "ios",
    ubicacion: { provincia: ubic.provincia, latitud: ubic.latitud, longitud: ubic.longitud },
    sintetico: true,
  };
});

console.log(JSON.stringify(clientes, null, 2));
