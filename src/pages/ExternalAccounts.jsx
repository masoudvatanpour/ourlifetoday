import InfoPopup from '../components/InfoPopup';
import AppHeader from '../components/AppHeader';
import PushPressExecutor from '../components/PushPressExecutor';
import ConnectionSection from '../components/ConnectionSection';

export default function ExternalAccounts() {
  return <>
    <AppHeader title="External Accounts" />
    <main className="content connection-center">
      <header className="page-head"><h1>External Accounts</h1></header>
      <PushPressExecutor />
      <ConnectionSection title="King County Library System" subtitle="Not connected">
        <p>Saved items only<InfoPopup title="Library sync">Library Tracker shows saved items. Direct account sync is unavailable while we wait for KCLS to confirm supported access.</InfoPopup></p>
        <a className="olt-quiet" href="/library">Open Library Tracker</a>
      </ConnectionSection>
    </main>
  </>;
}
