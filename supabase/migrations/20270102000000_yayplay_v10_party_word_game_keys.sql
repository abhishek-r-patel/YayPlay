-- YayPlay Platform v10 — Allow-list update for Party & Word 7-game batch
-- Keeps already-applied v1-v9 migrations immutable.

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
    'hot-potato-meteor'
  );
$$;

revoke all on function public.yay_allow_game_key(text) from public, anon;
grant execute on function public.yay_allow_game_key(text) to authenticated;
