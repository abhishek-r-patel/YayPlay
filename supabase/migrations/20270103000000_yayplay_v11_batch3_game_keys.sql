-- YayPlay Platform v11 — Allow-list update for batch-3 7-game expansion (20 playable)
-- Keeps already-applied v1-v10 migrations immutable. Draft only — do not apply without approval.

create or replace function public.yay_allow_game_key(p_game_key text)
returns boolean
language sql
immutable
as $$
  select p_game_key in (
    'yuno',
    'noughts-and-crosses',
    'four-in-a-row',
    'snakes-and-ladders',
    'make-21',
    'ludo-blitz',
    'colour-clash',
    'simon-says',
    'quiz-show',
    'word-rush',
    'fib-finder',
    'bomb-pass',
    'hot-potato-meteor',
    'category-crunch',
    'memory-match',
    'dots-and-boxes',
    'snap',
    'pass-the-poison',
    'battleships',
    'bluff-cheat'
  );
$$;

revoke all on function public.yay_allow_game_key(text) from public, anon;
grant execute on function public.yay_allow_game_key(text) to authenticated;
