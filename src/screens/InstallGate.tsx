import { Icon } from '../components/Icon.tsx';
import { allowBrowser, canContinueInBrowser, isIOS } from '../lib/install.ts';

export function InstallGate({ onContinue }: { onContinue: () => void }) {
  const ios = isIOS();
  return (
    <main className="gate">
      <img className="gate-icon" src={`${import.meta.env.BASE_URL}apple-touch-icon-180x180.png`} alt="" />
      <h1>Installera appen först</h1>
      <p className="lead">
        Träningsdatan sparas bara i appen på hemskärmen. {ios
          ? 'I en vanlig Safari-flik sparas den på ett annat ställe och syns inte i appen.'
          : 'Lägg till appen så att den alltid fungerar, även utan nät.'}
      </p>
      {ios ? (
        <section className="card" aria-label="Så här gör du">
          <ol className="steps">
            <li><span>Öppna sidan i <strong>Safari</strong>.</span></li>
            <li><span>Tryck på <strong>Dela</strong> <Icon name="share" size={18} className="inline-ic" />.</span></li>
            <li><span>Välj <strong>Lägg till på hemskärmen</strong> <Icon name="plusSquare" size={18} className="inline-ic" />.</span></li>
            <li><span>Öppna <strong>Träning</strong> från hemskärmen.</span></li>
          </ol>
        </section>
      ) : (
        <section className="card" aria-label="Så här gör du">
          <ol className="steps">
            <li><span>I Chrome eller Edge: klicka på <strong>installera-ikonen</strong> i adressfältet.</span></li>
            <li><span>Öppna <strong>Träning</strong> från Start-menyn eller skrivbordet.</span></li>
          </ol>
        </section>
      )}
      {canContinueInBrowser() && (
        <button
          className="secondary press"
          onClick={() => { allowBrowser(); onContinue(); }}
        >
          Fortsätt i webbläsaren
        </button>
      )}
    </main>
  );
}
