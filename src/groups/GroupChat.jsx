import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fetchMessages, sendMessage } from "./groupApi";

const POLL_MS = 5000;
const BODY_MAX = 2000; // same limit as the API
const NEAR_BOTTOM_PX = 80;

// Joins two sets of messages: every id once, oldest first. The same message can arrive twice
// (as the answer to sending and from polling).
const mergeMessages = (current, incoming) => {
  const byId = new Map(current.map((m) => [m.id, m]));
  incoming.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((a, b) => a.id - b.id);
};

const timeOf = (value) => {
  const date = new Date(value);
  const time = date.toLocaleTimeString("fi-FI", { hour: "2-digit", minute: "2-digit" });
  const isToday = date.toDateString() === new Date().toDateString();
  return isToday ? time : `${date.toLocaleDateString("fi-FI")} ${time}`;
};

// Chat of one group, for members only (the server checks the membership on every request).
// onAccessLost(error) is called when the server answers 401, 403 or 404: the page then
// removes the chat from the screen.
export default function GroupChat({ groupId, userId, onAccessLost }) {
  const [messages, setMessages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);

  const listRef = useRef(null);
  const nearBottom = useRef(true);
  const distanceFromEnd = useRef(null); // set while older messages are being added to the top

  const accessLostRef = useRef(onAccessLost);
  useEffect(() => {
    accessLostRef.current = onAccessLost;
  }, [onAccessLost]);

  // Returns true when the error means that the user may not see this chat any more.
  const handleAccessLost = (error) => {
    if (![401, 403, 404].includes(error.status)) return false;
    setMessages([]);
    accessLostRef.current(error);
    return true;
  };

  // Polling: the latest messages first, then every 5 seconds only those after the last known id.
  useEffect(() => {
    let stopped = false;
    let running = false;
    // Moved only by this loop, not by sending: another member's message can be stored just before
    // our own one, and it would be skipped if our own id became the cursor.
    let lastId = null;

    const refresh = async () => {
      if (stopped || running || document.hidden) return;
      running = true;
      try {
        let more = true;
        while (more && !stopped) {
          const firstLoad = lastId === null;
          const data = await fetchMessages(groupId, firstLoad ? {} : { after: lastId });
          if (stopped) return;
          if (firstLoad) setHasOlder(data.has_more);
          if (data.items.length > 0) {
            lastId = data.items.at(-1).id;
            setMessages((current) => mergeMessages(current, data.items));
          }
          more = !firstLoad && data.has_more;
        }
        setLoaded(true);
        setLoadError(null);
      } catch (error) {
        if (stopped) return;
        if (handleAccessLost(error)) stopped = true;
        else setLoadError(error.message);
      } finally {
        running = false;
      }
    };

    refresh();
    const timer = setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh); // refresh at once when the tab is shown again
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [groupId]);

  // Scrolling after the list has changed: keep the reading position when older messages were added,
  // otherwise follow new messages only if the user is already at the end.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (distanceFromEnd.current !== null) {
      list.scrollTop = list.scrollHeight - distanceFromEnd.current;
      distanceFromEnd.current = null;
    } else if (nearBottom.current) {
      list.scrollTop = list.scrollHeight;
    }
  }, [messages]);

  const onScroll = () => {
    const list = listRef.current;
    nearBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_BOTTOM_PX;
  };

  const loadOlder = async () => {
    if (loadingOlder) return;
    setLoadingOlder(true);
    try {
      const data = await fetchMessages(groupId, { before: messages[0].id });
      const list = listRef.current;
      if (list) distanceFromEnd.current = list.scrollHeight - list.scrollTop;
      setMessages((current) => mergeMessages(current, data.items));
      setHasOlder(data.has_more);
      setLoadError(null);
    } catch (error) {
      if (!handleAccessLost(error)) setLoadError(error.message);
    } finally {
      setLoadingOlder(false);
    }
  };

  const body = text.trim();
  const length = [...body].length;
  const tooLong = length > BODY_MAX;

  const submit = async (event) => {
    event.preventDefault();
    if (sending || !body || tooLong) return;
    setSending(true);
    setSendError(null);
    try {
      const message = await sendMessage(groupId, body);
      nearBottom.current = true; // the user always sees their own new message
      setMessages((current) => mergeMessages(current, [message]));
      setText("");
    } catch (error) {
      if (!handleAccessLost(error)) setSendError(error.message); // the text stays in the field
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
  };

  const error = tooLong ? `Viesti on liian pitkä (${length} / ${BODY_MAX} merkkiä).` : sendError;

  return (
    <section aria-labelledby="chat-title">
      <h2 id="chat-title">Ryhmäkeskustelu</h2>
      <div className="chat">
        <div className="chat__list" ref={listRef} onScroll={onScroll} role="log" aria-labelledby="chat-title" tabIndex={0}>
          {!loaded && !loadError && <p className="group-empty" role="status">Ladataan viestejä…</p>}
          {loaded && messages.length === 0 && (
            <p className="group-empty">Ei vielä viestejä. Aloita keskustelu!</p>
          )}
          {hasOlder && (
            <button className="button button--secondary chat__older" type="button" disabled={loadingOlder} onClick={loadOlder}>
              {loadingOlder ? "Ladataan…" : "Näytä vanhemmat viestit"}
            </button>
          )}
          {messages.map((m) => (
            <article className={`chat__message${m.author?.id === userId ? " chat__message--own" : ""}`} key={m.id}>
              <p className="chat__meta">
                <strong>{m.author?.nickname ?? "Poistettu käyttäjä"}</strong>{" "}
                <time dateTime={m.created_at}>{timeOf(m.created_at)}</time>
              </p>
              <p className="chat__body">{m.body}</p>
            </article>
          ))}
        </div>
        {loadError && <p className="group-error" role="alert">{loadError}</p>}
        <form className="chat__form" onSubmit={submit}>
          <textarea rows={2} value={text} readOnly={sending} placeholder="Kirjoita viesti..." aria-label="Viesti"
            aria-invalid={!!error} aria-describedby={error ? "chat-error" : undefined}
            onKeyDown={onKeyDown} onChange={(e) => { setText(e.target.value); setSendError(null); }} />
          <button className="button" type="submit" disabled={sending || !body || tooLong}>
            {sending ? "Lähetetään…" : "Lähetä"}
          </button>
        </form>
        {error && <p id="chat-error" className="group-error" role="alert">{error}</p>}
      </div>
    </section>
  );
}
