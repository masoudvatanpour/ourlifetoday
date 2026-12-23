import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { studioFile } from '../lib/studio';

export default function Studio() {
  const { id } = useParams();
  const [page, setPage] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    async function open() {
      try {
        const content = (/^[1-9]\d?$/.test(id) || id === 'classic-stories') && await studioFile(id, controller.signal);
        if (!controller.signal.aborted) setPage(content || false);
      } catch {
        if (!controller.signal.aborted) setPage(false);
      }
    }
    open();
    return () => controller.abort();
  }, [id]);
  if (page) return <iframe title={id === 'classic-stories' ? 'Classic Storybooks' : 'My Studio'} className="w-full h-dvh block" srcDoc={page} />;
  return <main className="content"><a className="olt-quiet" href="/apps/">All apps</a>
    <p role="status" className="mt-5">{page === null ? 'Opening…' : 'This app is unavailable for this account.'}</p></main>;
}
