import { useEffect, useState } from "react";
import { chapters } from "../lib/cookbook";
import { supabase } from "../lib/supabase";

// Cookbook chapters are generic content. Personal notes are read from
// cookbook_notes (owner-RLS); if the migration has not been applied yet the
// chapters still render and the notes area explains itself.
export default function Cookbook() {
  const [notes, setNotes] = useState(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("cookbook_notes")
          .select("chapter_id,body")
          .order("created_at");
        if (live) setNotes(error ? {} : Object.fromEntries(data.map((n) => [n.chapter_id, n.body])));
      } catch {
        if (live) setNotes({});
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="cookbook">
      {chapters.map((chapter) => (
        <article key={chapter.id} className="cookbook-chapter">
          <img src={chapter.image} alt={chapter.title} loading="lazy" />
          <h2>{chapter.title}</h2>
          <p className="cookbook-subtitle">{chapter.subtitle}</p>
          <p>{chapter.intro}</p>
          {chapter.sections.map((section) => (
            <div key={section.heading}>
              <h3>{section.heading}</h3>
              <ul>
                {section.items.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
          <div className="cookbook-notes">
            <h3>Your notes</h3>
            {notes === null ? (
              <p>Loading your notes…</p>
            ) : notes[chapter.id] ? (
              <p className="whitespace-pre-wrap">{notes[chapter.id]}</p>
            ) : (
              <p>No personal notes saved for this chapter yet.</p>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
