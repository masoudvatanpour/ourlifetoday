import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, LockKeyhole, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import SignOut from '../components/SignOut';
import './FamilyBooks.css';

const safeImage = value => typeof value === 'string' && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : null;
const bookFields = 'id,title,subtitle,blurb,dedication,pages,status';
const shelfFields = 'id,title,subtitle,blurb,status';

export default function FamilyBooks() {
  const [books, setBooks] = useState([]);
  const [selected, setSelected] = useState(null);
  const [book, setBook] = useState(null);
  const [page, setPage] = useState(0);
  const [art, setArt] = useState(null);
  const [artPending, setArtPending] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [reload, setReload] = useState(0);
  const [large, setLarge] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const heading = useRef(null);
  const shelfHeading = useRef(null);
  const lastBookId = useRef(null);
  const firstLoad = useRef(true);

  useEffect(() => {
    if (selected) return;
    const controller = new AbortController();
    setBusy(true); setError('');
    supabase.from('family_storybooks').select(shelfFields).order('created_at', { ascending:false }).abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (controller.signal.aborted) return;
        if (error) setError('Your private shelf could not load.');
        else setBooks(data || []);
        setBusy(false);
      }).catch(() => { if (!controller.signal.aborted) { setError('Your private shelf could not load.'); setBusy(false); } });
    return () => controller.abort();
  }, [selected, reload]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    setBook(null); setArt(null); setBusy(true); setError('');
    supabase.from('family_storybooks').select(bookFields).eq('id',selected).abortSignal(controller.signal).maybeSingle()
      .then(({ data, error }) => {
        if (controller.signal.aborted) return;
        if (error || !data || !Array.isArray(data.pages) || !data.pages.length) setError('This book is unavailable.');
        else { setBook(data); setPage(0); }
        setBusy(false);
      }).catch(() => { if (!controller.signal.aborted) { setError('This book is unavailable.'); setBusy(false); } });
    return () => controller.abort();
  }, [selected, reload]);

  useEffect(() => {
    if (!book) return;
    const controller = new AbortController();
    setArt(null); setArtPending(true);
    supabase.from('family_storybook_art').select('image_data,alt_text').eq('book_id',book.id).eq('page_index',page)
      .abortSignal(controller.signal).maybeSingle().then(({ data, error }) => {
        if (controller.signal.aborted) return;
        const image = !error && safeImage(data?.image_data);
        setArt(image ? { image, alt:data.alt_text || 'Story illustration', page, bookId:book.id } : null);
        setArtPending(false);
      }).catch(() => { if (!controller.signal.aborted) setArtPending(false); });
    return () => controller.abort();
  }, [book, page]);

  useEffect(() => {
    if (book && !busy) { heading.current?.focus({ preventScroll:true }); window.scrollTo(0,0); }
    else if (!selected && !busy && !firstLoad.current) {
      const lastCard = lastBookId.current ? document.getElementById('private-book-'+lastBookId.current) : null;
      (lastCard || shelfHeading.current)?.focus();
    }
    if (!busy) firstLoad.current = false;
  }, [book, page, selected, busy]);

  function turn(delta) {
    setPage(current => Math.max(0, Math.min(book.pages.length,current + delta)));
  }
  function backToShelf() {
    setSelected(null); setBook(null); setArt(null); setPage(0); setError(''); setBusy(true);
  }
  useEffect(() => {
    if (!book) return;
    function onKey(e) {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); turn(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); turn(1); }
      if (e.key === 'Escape') { e.preventDefault(); backToShelf(); }
    }
    window.addEventListener('keydown',onKey);
    return () => window.removeEventListener('keydown',onKey);
  }, [book]);

  async function removeBook() {
    if (!book || !window.confirm('Delete this book and its illustrations from your account? This cannot be undone.')) return;
    setDeleting(true);
    const { error } = await supabase.from('family_storybooks').delete().eq('id',book.id);
    setDeleting(false);
    if (error) { setError('Could not delete this book. Please try again.'); return; }
    setBooks(old => old.filter(item => item.id !== book.id));
    backToShelf();
  }

  const spread = book && page > 0 ? book.pages[page-1] : null;
  const image = art?.page === page && art?.bookId === book?.id ? art : null;
  return <main className="family-books">
    <header className="fb-top">
      <a className="olt-quiet" href="/apps/"><ArrowLeft size={18} aria-hidden /> All apps</a>
      <span><LockKeyhole size={15} aria-hidden /> Private family shelf</span>
      <SignOut />
    </header>
    {!selected && <section className="fb-shelf">
      <div className="fb-hero">
        <BookOpen size={30} aria-hidden />
        <h1 ref={shelfHeading} tabIndex={-1}>Our family stories</h1>
        <p>Keep the adventures that belong to your family.</p>
        <a className="fb-quiet" href="/studio/classic-stories"><BookOpen size={19} aria-hidden /> Open classic collection</a>
      </div>
      {busy && <p role="status">Opening your bookshelf…</p>}
      {!busy && books.length === 0 && !error && <p className="fb-empty">No private books yet.</p>}
      <div className="fb-books">
        {books.map(item => <FamilyBookCard key={item.id} item={item}
          onOpen={() => { lastBookId.current=item.id; setSelected(item.id); }} />)}
      </div>
    </section>}
    {selected && busy && <p role="status" className="fb-empty">Opening your book…</p>}
    {selected && !book && !busy && <button type="button" className="fb-button" onClick={backToShelf}>Back to shelf</button>}
    {error && <div className="fb-error" role="alert">{error} <button onClick={() => setReload(x=>x+1)}>Try again</button></div>}
    {book && <section className="fb-reader" aria-label={book.title}>
      <div className="fb-reader-top"><button className="fb-quiet" onClick={backToShelf}><BookOpen size={19} aria-hidden /> Shelf</button>
        <div className="fb-progress" aria-label={page === 0 ? 'Title page' : 'Spread '+page+' of '+book.pages.length}>
          <span>{page === 0 ? 'Title page' : 'Spread '+page+' of '+book.pages.length}</span>
          <progress max={book.pages.length} value={page} />
        </div>
        <button className="fb-quiet" aria-pressed={large} onClick={()=>setLarge(!large)}>Aa <span className="fb-size-label">{large ? 'Smaller' : 'Larger'}</span></button>
      </div>
      {book.status === 'draft' && <p className="fb-draft-notice">Manuscript preview · personalized illustrations are not yet finished.</p>}
      <article className={'fb-spread'+ (image ? ' with-art':'') + (large ? ' large':'')}>
        {image && <figure className="fb-art"><img src={image.image} alt={image.alt} /></figure>}
        {page===0 ? <div className="fb-title-page">
          <span className="fb-cover-ornament" aria-hidden="true">✦</span>
          <h1 tabIndex={-1} ref={heading}>{book.title}</h1>
          <p className="fb-subtitle">{book.subtitle}</p>
          <div className="fb-rule" aria-hidden="true" /><p className="fb-dedication">{book.dedication}</p>
          <span className="fb-cover-ornament" aria-hidden="true">✦</span>
        </div> : <div className="fb-paper">
          <h1 tabIndex={-1} ref={heading}>{spread.heading}</h1>
          {String(spread.text).split('\n\n').map((para,i)=><p key={i}>{para}</p>)}
          {page===book.pages.length && <span className="fb-end">The End · ✦</span>}
        </div>}
      </article>
      {book.status==='illustrated' && (artPending || !image) && <p role="status" className="fb-art-status">{artPending?'Loading illustration…':'Illustration unavailable. The story is still readable.'}</p>}
      <nav className="fb-nav" aria-label="Book pages">
        <button className="fb-button prev" disabled={page===0} onClick={()=>turn(-1)}><ChevronLeft aria-hidden /> Previous</button>
        <span>{page===0?'Cover':page+' / '+book.pages.length}</span>
        {page < book.pages.length ? <button className="fb-button" onClick={()=>turn(1)}>{page===0?'Start reading':'Next'} <ChevronRight aria-hidden /></button>
          : <button className="fb-button" onClick={backToShelf}>Back to shelf <BookOpen aria-hidden /></button>}
      </nav>
      <div className="fb-reader-footer"><button type="button" className="fb-quiet fb-delete" disabled={deleting} onClick={removeBook}><Trash2 size={16} aria-hidden /> Delete book</button></div>
    </section>}
    <footer className="fb-footer"><a href="/apps/">All apps</a><a href="/privacy/#families">Privacy &amp; help</a><span>Sign out on shared devices.</span></footer>
  </main>;
}

function FamilyBookCard({ item, onOpen }) {
  const [cover, setCover] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    supabase.from('family_storybook_art').select('image_data').eq('book_id',item.id).eq('page_index',0)
      .abortSignal(controller.signal).maybeSingle().then(({ data, error }) => {
        if (!controller.signal.aborted && !error) setCover(safeImage(data?.image_data));
      }).catch(()=>{});
    return ()=>controller.abort();
  }, [item.id]);
  return <button type="button" id={'private-book-'+item.id} className="fb-book-card" onClick={onOpen}>
    {cover ? <img className="fb-card-art" src={cover} alt="" /> : <div className="fb-cover">
      <span className="fb-cover-ornament" aria-hidden="true">✦</span>
      <span className="fb-cover-title">{item.title}</span><span className="fb-cover-subtitle">{item.subtitle}</span>
      <span className="fb-cover-ornament" aria-hidden="true">✦</span></div>}
    <div className="fb-book-info"><strong>{item.title}</strong><p>{item.blurb}</p>
      {item.status === 'draft' && <span className="fb-draft">Manuscript · illustrations in progress</span>}
      <span className="fb-open">Open book <ChevronRight size={17} aria-hidden /></span>
    </div>
  </button>;
}
