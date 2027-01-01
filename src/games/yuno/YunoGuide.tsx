import { BookOpen, X } from 'lucide-react'
import { useRef } from 'react'
import { codelessReturnEnabled } from '../../platform/lib/clientRoom'

export function YunoGuide() {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button type="button" className="button button-secondary game-guide-btn" aria-label="How to play yUno"
      onClick={() => dialog.current?.showModal()}><BookOpen aria-hidden="true" />Rules</button>
    <dialog ref={dialog} className="yuno-guide" aria-labelledby="yuno-guide-title">
      <button type="button" className="guide-close" aria-label="Close yUno guide"
        onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button>
      <span className="eyebrow">108-CARD RULES</span>
      <h2 id="yuno-guide-title">How to play yUno</h2>
      <ol>
        <li><strong>Deal seven.</strong> The dealer and player order are selected at the start. Action cards revealed as the opening card take their normal first-turn effect. A Wild Draw Four is put back and replaced.</li>
        <li><strong>Match the active color, value or action.</strong> Wild cards can be played and choose the next color. You may draw one card instead, even if you could play. If the drawn card matches, play it now or keep it; you cannot play another card from your hand.</li>
        <li><strong>Action cards.</strong> Skip misses the next player. Reverse changes direction and acts as Skip with two players. Draw Two gives two cards and skips. Draw penalties do not stack.</li>
        <li><strong>Wild Draw Four.</strong> It is legal only without a card matching the active color. The next player accepts four and misses, or challenges. A correct challenge makes the player who played it draw four and gives the challenger the turn. An incorrect challenge makes the challenger draw six and miss. The challenged hand is shown privately only to that challenger. A 60-second timeout accepts four.</li>
        <li><strong>Last card.</strong> Call after your play leaves one card. Another player may catch a missed call before the next player makes a valid move. A caught player draws two. There is no automatic timer penalty.</li>
        <li><strong>Win the round.</strong> First to empty their hand wins. Number cards score their value; colored actions score 20; Wilds score 50. Resolve the final action before scoring. First to 500 points wins the match.</li>
        <li><strong>Reconnect.</strong> {codelessReturnEnabled()
          ? 'On this phone, reopen the room link. On another phone, choose I was already playing, pick your name and ask the host to let you back in. Your cards and score stay with your place.'
          : 'Keep your private eight-character place code. It gets your place back on another phone while the room is open, and changes after use. Anyone with it can take your place.'}</li>
        <li><strong>Leaving.</strong> Leaving during a round is treated as a disconnect. Explicitly leaving between rounds is DQ. One eligible player left wins by room-only walkover.</li>
      </ol>
      <p className="guide-note">The optional 30/60/90-second turn timer is a YayPlay addition, not part of the standard card rules. Challenge reveals are an intentional private exception to ordinary hand privacy.</p>
      <button type="button" className="button button-primary" onClick={() => dialog.current?.close()}><X aria-hidden="true" />Close guide</button>
    </dialog>
  </>
}
