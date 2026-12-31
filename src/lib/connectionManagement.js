const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export async function generateCredential(kind,cryptoImpl=globalThis.crypto){
  const prefix={code:'olt_code_',entries:'olt_',worker:'olt_',mcp:'olt_read_',widget:'olt_widget_'}[kind];
  if(!prefix)throw new Error('Unknown credential type');
  const token=prefix+hex(cryptoImpl.getRandomValues(new Uint8Array(32)));
  return {token,fingerprint:hex(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(token))))};
}
export const workerConnectionName=connection=>(connection.agent==='muse'?'Muse':'Codex')+' · '+connection.app.title;
export const workerPermissions=connection=>connection.app.id==='reminders'?'Legacy full-list reminders sync':connection.app.id==='workout'?'Workout Ask / gym sync'+(connection.actions?' · May propose actions':''):'Directory Ask'+(connection.actions?' · May propose actions':'');
