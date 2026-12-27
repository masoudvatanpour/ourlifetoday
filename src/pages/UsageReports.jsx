import AppHeader from '../components/AppHeader';
import WeeklyReports from '../components/WeeklyReports';

export default function UsageReports() {
  return <>
    <AppHeader title="Usage Reports" />
    <main className="content">
      <header className="page-head"><h1>Usage Reports</h1></header>
      <WeeklyReports />
    </main>
  </>;
}
