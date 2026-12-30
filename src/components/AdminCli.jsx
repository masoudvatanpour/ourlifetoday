import InfoPopup from './InfoPopup';
import ConnectionSection from './ConnectionSection';
import {useState} from 'react';

export const ADMIN_COMMANDS=[
  {id:'deploy-pushpress',label:'Deploy PushPress executor',command:'gh workflow run admin-cli.yml -f action=deploy-pushpress',note:'Deploys olt-pushpress Edge Function from main.'},
  {id:'deploy-functions',label:'Deploy all Edge Functions',command:'gh workflow run admin-cli.yml -f action=deploy-functions',note:'Deploys every function in supabase/functions.'},
  {id:'migrations',label:'Run migrations',command:'gh workflow run admin-cli.yml -f action=migrations',note:'Applies pending Supabase migrations.'},
  {id:'status',label:'Executor status',command:'supabase functions list',note:'Local check; live mode is in PushPress executor above.'},
];

export default function AdminCli(){
  const [copied,setCopied]=useState('');
  async function copy(c){
    try{await navigator.clipboard.writeText(c.command);setCopied(c.id);}catch{setCopied('');}
  }
  return <ConnectionSection title="Admin CLI" subtitle="Preset commands, no AI needed">
    <h3 className="font-bold">Setup<InfoPopup title="Running admin commands">Run in a terminal with GitHub CLI, or GitHub → Actions → Admin CLI → Run workflow. One-time setup: repo secrets SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF, SUPABASE_DB_PASSWORD. No secrets in browser, no arbitrary shell.</InfoPopup></h3>
    {ADMIN_COMMANDS.map(c=><section className="connection-activity" key={c.id}>
      <h3 className="font-bold">{c.label}</h3>
      <p className="text-sm">{c.note}</p>
      <code className="text-sm">{c.command}</code>{' '}
      <button className="olt-quiet" onClick={()=>copy(c)}>{copied===c.id?'Copied':'Copy'}</button>
    </section>)}
  </ConnectionSection>;
}
