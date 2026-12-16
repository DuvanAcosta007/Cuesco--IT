// Pantalla de carga con la animación del logo de Extractora El Estero. Es la misma de la carga
// inicial (index.html): los estilos y las animaciones viven allí con la clase "splash-estero".
// Se usa, por ejemplo, al iniciar sesión.
const CAPAS = ['engranaje', 'palma', 'gota', 'nombre', 'lema'];

export default function PantallaCarga({ saliendo = false, etiqueta = 'Cargando' }) {
  return (
    <div role="status" aria-label={etiqueta} className={`splash-estero ${saliendo ? 'oculto' : ''}`}>
      <div className="escena" aria-hidden="true">
        {CAPAS.map((c) => (
          <img key={c} className={`capa estero-${c}`} src={`/capas-estero/estero-${c}.webp`} alt="" />
        ))}
      </div>
    </div>
  );
}
