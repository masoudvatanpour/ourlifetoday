import AppHeader from '../components/AppHeader';
import BusHealth from '../components/BusHealth';

export default function MessageBus() {
  return <>
    <AppHeader title="Message Bus" />
    <main className="content connection-center">
      <header className="page-head"><h1>Message Bus</h1></header>
      <BusHealth />
    </main>
  </>;
}
