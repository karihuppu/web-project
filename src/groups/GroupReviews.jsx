import { useEffect, useState } from "react";
import { useAuth } from "../auth/useAuth";
import { fetchGroupReviews } from "./groupApi";

const PAGE_SIZE = 5;

// Reviews written by the group's members. Shown to members only; the server checks it too.
export default function GroupReviews({ groupId, navigate }) {
  const { logout } = useAuth();
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState({ offset: null, items: [], error: null });

  useEffect(() => {
    let cancelled = false;
    // One extra row tells whether there is a next page.
    fetchGroupReviews(groupId, { limit: PAGE_SIZE + 1, offset })
      .then((items) => !cancelled && setState({ offset, items, error: null }))
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 401) logout();
        else setState({ offset, items: [], error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [groupId, offset, logout]);

  const ready = state.offset === offset;
  const hasNext = state.items.length > PAGE_SIZE;

  const openMovie = (event, href) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  };

  return (
    <section aria-labelledby="group-reviews-title">
      <h2 id="group-reviews-title">Ryhmän arvostelut</h2>
      {!ready && <p className="message message--info" role="status">Ladataan arvosteluja…</p>}
      {ready && state.error && <p className="message message--error" role="alert">{state.error}</p>}
      {ready && !state.error && state.items.length === 0 && (
        <p className="group-empty">Ryhmän jäsenet eivät ole vielä arvostelleet elokuvia.</p>
      )}
      {ready && state.items.length > 0 && (
        <ul className="group-list">
          {state.items.slice(0, PAGE_SIZE).map((r) => (
            <li className="group-review" key={r.id}>
              {r.movie.poster_path && (
                <img className="group-review__poster" src={`https://image.tmdb.org/t/p/w154${r.movie.poster_path}`}
                  alt="" loading="lazy" />
              )}
              <div className="group-review__body">
                <div className="group-review__head">
                  <a className="group-row__name" href={`/movies/${r.movie.id}`}
                    onClick={(event) => openMovie(event, `/movies/${r.movie.id}`)}>
                    {r.movie.title}
                  </a>
                  <span className="group-review__rating" role="img" aria-label={`${r.rating} tähteä viidestä`}>
                    {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
                  </span>
                </div>
                {r.comment && <p className="group-review__comment">{r.comment}</p>}
                <p className="group-row__meta">
                  {r.author.nickname} · {new Date(r.created_at).toLocaleDateString("fi-FI")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {ready && (offset > 0 || hasNext) && (
        <nav className="pagination group-pagination" aria-label="Ryhmän arvostelujen sivut">
          <button className="button button--secondary" type="button" disabled={offset === 0}
            onClick={() => setOffset(offset - PAGE_SIZE)}>
            ← Edelliset
          </button>
          <span>Sivu {offset / PAGE_SIZE + 1}</span>
          <button className="button button--secondary" type="button" disabled={!hasNext}
            onClick={() => setOffset(offset + PAGE_SIZE)}>
            Seuraavat →
          </button>
        </nav>
      )}
    </section>
  );
}
