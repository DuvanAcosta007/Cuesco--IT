import Hero from '../components/Hero';
import Features from '../components/Features';
import backgroundImage from '../assets/home.jpg';

// El encabezado y el pie de página los pone App.jsx (iguales en todas las páginas).
export default function Home({ user, onNavigate }) {
  return (
    <>
      <div className="relative">
        {/* Foto de la planta: recorte en su tamaño original (sin estirar), pegada a la derecha y desvanecida hacia el texto */}
        <div aria-hidden="true" className="absolute inset-0 bg-page overflow-hidden">
          <div
            className="absolute inset-y-0 right-0 h-full aspect-[870/745] max-w-full bg-no-repeat bg-cover bg-center"
            style={{ backgroundImage: `url(${backgroundImage})`, WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 38%)', maskImage: 'linear-gradient(to right, transparent 0%, #000 38%)' }}
          />
          {/* En celular y tablet el texto va encima de la foto: velo de lectura */}
          <div className="absolute inset-0 xl:hidden bg-linear-to-b from-page via-page/90 to-page/50" />
        </div>
        <div className="relative">
          <Hero user={user} onNavigate={onNavigate} />
        </div>
      </div>

      <div className="bg-surface border-t border-line">
        <Features />
      </div>
    </>
  );
}
