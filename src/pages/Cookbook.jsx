import { useEffect, useState } from "react";
import { chapters } from "../lib/cookbook";
import { supabase } from "../lib/supabase";

const chapterIds = chapters.map(({ id }) => id);

export default function Cookbook() {
  const [notes, setNotes] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const { data, error } = await supabase
          .from("cookbook_notes")
          .select("chapter_id,body")
          .in("chapter_id", chapterIds)
          .limit(chapterIds.length)
          .abortSignal(signal);
        if (error) throw error;
        if (!signal.aborted) setNotes(new Map(data.map((row) => [row.chapter_id, row.body])));
      } catch {
        if (!signal.aborted) setNotes(undefined);
      }
    }
    load();
    return () => controller.abort();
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
            ) : !notes ? (
              <p role="status">Couldn’t load your notes. Try reopening Cookbook.</p>
            ) : notes.has(chapter.id) ? (
              <p className="whitespace-pre-wrap">{notes.get(chapter.id)}</p>
            ) : (
              <p>No personal notes saved for this chapter yet.</p>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
