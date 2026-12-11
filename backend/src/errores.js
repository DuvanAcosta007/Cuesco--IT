// Error "esperado": se responde al cliente con su mensaje y código HTTP.
export class ErrorApi extends Error {
  constructor(estado, mensaje, extra = {}) {
    super(mensaje);
    this.estado = estado;
    this.extra = extra;
  }
}

export const noEncontrado = (que = 'El registro') => new ErrorApi(404, `${que} no existe.`);
export const conflicto = (mensaje, extra) => new ErrorApi(409, mensaje, extra);
