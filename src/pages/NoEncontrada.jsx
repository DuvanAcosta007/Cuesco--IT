import Page from '../components/ui/Page';
import Button from '../components/ui/Button';

// Se muestra cuando la dirección (#/algo) no corresponde a ninguna sección.
export default function NoEncontrada({ user, onNavigate }) {
  return (
    <Page>
      <section className="max-w-xl mx-auto text-center py-16">
        <p className="text-accent-700 font-bold text-sm tracking-widest uppercase">Error 404</p>
        <h1 className="mt-2 text-3xl font-extrabold text-ink">No encontramos esta página</h1>
        <p className="mt-3 text-ink-soft">La dirección no existe o fue movida. Vuelve al inicio para seguir trabajando.</p>
        <div className="mt-6">
          <Button onClick={() => onNavigate(user ? 'dashboard' : 'home')}>{user ? 'Ir al Dashboard' : 'Ir al inicio'}</Button>
        </div>
      </section>
    </Page>
  );
}
