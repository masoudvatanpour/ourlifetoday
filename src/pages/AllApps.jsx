import AgentPanel from '../components/AgentPanel';
import { directory } from '../lib/agentApps';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { sections } from '../lib/apps';

export default function AllApps() {
  return (
    <main className="olt-entry">
      <header className="olt-entry-top"><Brand /><div className="flex items-center gap-3"><AgentPanel app={directory} /><SignOut /></div></header>
      <h1 className="mt-8 text-4xl sm:text-5xl font-black tracking-tight">All apps</h1>
      <div className="olt-directory">
        {sections.map(({ title, note, apps }) => apps.length === 1 ? (
          <AppCard key={title} app={apps[0]} category={title} />
        ) : (
          <section key={title} className="olt-group">
            <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
            {note && <p className="mt-1 text-sm text-gray-600">{note}</p>}
            <div className="olt-cards">
              {apps.map(app => <AppCard key={app.href} app={app} />)}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

function AppCard({ app, category }) {
  const { title, href, icon, color, detail, id } = app;
  return (
    <a href={href} id={id} className={category ? 'olt-app-card olt-shortcut' : 'olt-app-card'} style={{ '--accent': color }}>
      <span aria-hidden="true" className="olt-app-icon">{icon}</span>
      <div>
        {category && <h2 className="text-xl font-extrabold tracking-tight">{category}</h2>}
        <h3 className="font-extrabold leading-tight">{title}</h3>
        <p className="mt-1 text-sm leading-snug text-gray-600">{detail}</p>
      </div>
      <svg aria-hidden="true" className="olt-app-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={href.startsWith('https:') ? 'M5 19 19 5H7 M19 5v12' : 'M3 12h18m-7-7 7 7-7 7'} />
      </svg>
    </a>
  );
}
