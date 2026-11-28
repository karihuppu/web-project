CREATE FUNCTION remove_member_shares()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    DELETE FROM watchlist_shares s
    USING watchlists w
    WHERE s.watchlist_id = w.id
      AND s.group_id = OLD.group_id
      AND w.user_id = OLD.user_id;
    RETURN NULL;
END;
$$;

CREATE TRIGGER group_members_remove_shares
    AFTER DELETE ON group_members
    FOR EACH ROW
    EXECUTE FUNCTION remove_member_shares();