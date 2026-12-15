import { Icon } from '../components/Icon.tsx';
import { requestImport } from '../lib/importBus.ts';
import { isStandalone } from '../lib/install.ts';

/** First start on a computer (no data yet): read in a backup from the phone. No install gate on computers. */
export function Welcome() {
  return (
    <main className="welcome">
      <div className="wel">
        <span className="appico"><Icon name="dumbbell" size={34} stroke={1.8} /></span>
        <h1>Välkommen till Träning</h1>
        <p className="lead2">
          Här ser du din träning på datorn, med stora grafer för månader och år. Datan finns på telefonen, så börja med att läsa in en backup därifrån.
        </p>
        <button className="primary press" onClick={() => requestImport()}>
          <span className="btn-in"><Icon name="download" size={18} />Läs in en backup från telefonen</span>
        </button>
        <section className="card" aria-label="Så hittar du backupen">
          <div className="card-h">Så hittar du backupen</div>
          <ol className="steps">
            <li><span>På telefonen: Idag → ⋯ → Exportera backup → spara i iCloud Drive.</span></li>
            <li><span>På datorn finns iCloud Drive i Utforskaren (med iCloud för Windows).</span></li>
            <li><span>Klicka på knappen ovan och välj filen.</span></li>
          </ol>
        </section>
        {!isStandalone() && (
          <div className="hint">
            <span className="ib"><Icon name="plusSquare" size={16} stroke={1.8} /></span>
            <span>Tips: installera appen med ikonen i adressfältet. Då får den ett eget fönster, en ikon i Start-menyn och fungerar utan internet.</span>
          </div>
        )}
      </div>
    </main>
  );
}
