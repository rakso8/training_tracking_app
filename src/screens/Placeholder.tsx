const TEXT: Record<string, { title: string; body: string }> = {
  manad: { title: 'Månad', body: 'Kalender, pass per typ, viktkurva och jämförelse med förra månaden kommer i nästa version.' },
  framsteg: { title: 'Framsteg', body: 'Viktkurva med mål, pass per vecka och personbästa per övning kommer i nästa version.' },
  ar: { title: 'År', body: 'Totalt antal pass, kilo ner, dagar sedan start och pass per månad kommer i nästa version.' },
};

export function Placeholder({ tab }: { tab: 'manad' | 'framsteg' | 'ar' }) {
  const t = TEXT[tab];
  return (
    <div className="screen">
      <header className="header">
        <div className="h-in"><h1 className="h-title">{t.title}</h1></div>
      </header>
      <div className="body">
        <section className="card soon">
          <div className="card-h">Kommer snart</div>
          <p className="text-block">{t.body}</p>
        </section>
      </div>
    </div>
  );
}
