// Tras un envío con errores, lleva el foco al primer campo inválido: así quien usa teclado o lector de
// pantalla sabe dónde corregir. Se espera un instante para que React ya haya marcado los campos.
export function enfocarPrimerError() {
  setTimeout(() => {
    const campo = document.querySelector('[role="dialog"] [aria-invalid="true"], main [aria-invalid="true"], [aria-invalid="true"]');
    campo?.focus?.();
  }, 0);
}
