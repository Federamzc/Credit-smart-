export class ErrorNegocio extends Error {
  constructor(
    public readonly codigo: string,
    mensaje: string,
    public readonly estadoHttp = 422,
  ) {
    super(mensaje);
  }
}

export class NoEncontrado extends ErrorNegocio {
  constructor(recurso: string) {
    super("no_encontrado", `${recurso} no encontrado`, 404);
  }
}
