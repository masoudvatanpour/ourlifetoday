import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { openStudioFile } from '../lib/studio';
import AppHeader from '../components/AppHeader';

export default function Studio() {
  const { id } = useParams();
  const [page, setPage] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    async function open() {
      try {
        const content = (/^[1-9]\d?$/.test(id) || id === 'classic-stories') && await openStudioFile(id, controller.signal);
        if (!controller.signal.aborted) setPage(content || false);
      } catch {
        if (!controller.signal.aborted) setPage(false);
      }
    }
    open();
    return () => controller.abort();
  }, [id]);
  if (page) return <iframe title={id === 'classic-stories' ? 'Classic Storybooks' : 'My Studio'} className="w-full h-dvh block" sandbox={page.shared ? 'allow-scripts allow-forms allow-downloads allow-modals allow-top-navigation-by-user-activation' : undefined} srcDoc={page.content} />;
  return <><AppHeader title="My Studio" /><main className="content">
    <p role="status" className="mt-5">{page === null ? 'Opening…' : 'This app is unavailable for this account.'}</p></main></>;
}
