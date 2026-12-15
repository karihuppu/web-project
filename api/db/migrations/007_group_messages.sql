-- 007_group_messages
-- Ryhmän keskustelu (FR-12, issue #12).
--
--   * Ryhmän poisto poistaa viestit (CASCADE).
--   * Tilin poisto jättää viestin ryhmään ilman kirjoittajaa (SET NULL, "Poistettu käyttäjä").
--   * Ryhmästä eroaminen ei muuta viestejä: viite on käyttäjään, ei jäsenyyteen.
--
-- Backend lukitsee ryhmän rivin ennen lisäystä (api/models/GroupMessage.js), joten saman ryhmän
-- viestit tallentuvat yksi kerrallaan ja id kasvaa tallennusjärjestyksessä. Siksi id toimii kursorina.
-- clock_timestamp() on lisäyshetki; now() olisi transaktion alku eli aika ennen lukon odotusta.
CREATE TABLE group_messages (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    group_id   INTEGER     NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
    user_id    INTEGER     REFERENCES users (id) ON DELETE SET NULL,
    body       TEXT        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT group_messages_body_chk
        CHECK (body = btrim(body) AND char_length(body) BETWEEN 1 AND 2000)
);

-- "Ryhmän viestit järjestyksessä" ja kursorit before / after.
CREATE INDEX group_messages_group_id_id_idx ON group_messages (group_id, id);

-- Tilin poisto etsii käyttäjän viestit.
CREATE INDEX group_messages_user_id_idx ON group_messages (user_id);
