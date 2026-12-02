import Hero from '../components/Hero';
import Features from '../components/Features';
import backgroundImage from '../assets/home.jpg';

// El encabezado y el pie de página los pone App.jsx (iguales en todas las páginas).
export default function Home({ user, onNavigate }) {
  return (
    <>
      <div className="relative">
        {/* Fondo con imagen y velo de lectura */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-right md:bg-center bg-no-repeat bg-page"
          style={{ backgroundImage: `url(${backgroundImage})` }}
        >
          <div className="absolute inset-0 bg-linear-to-b md:bg-linear-to-r from-page via-page/90 to-transparent" />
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
