import { getProfileSupabase } from './profileAuth'
import { getSupabase } from './supabase'

// The room seat and the optional profile use separate sign-ins. Linking passes a
// single-use token from the seat's session to the profile's session in this browser.

export async function fetchProfileLinkAlias(roomId: string): Promise<string | null> {
  const { data, error } = await getSupabase().rpc('yay_profile_link_status_v14', { p_room_id: roomId })
  if (error) throw new Error(error.message)
  const alias = (data as { alias?: unknown } | null)?.alias
  return typeof alias === 'string' ? alias : null
}

export async function linkProfileToRoom(roomId: string): Promise<void> {
  const request = await getSupabase().rpc('yay_request_profile_link_v14', { p_room_id: roomId })
  if (request.error) throw new Error(request.error.message)
  const { error } = await getProfileSupabase().rpc('yay_confirm_profile_link_v14', { p_token: request.data as string })
  if (error) throw new Error(error.message)
}

export async function unlinkProfileFromRoom(roomId: string): Promise<void> {
  const { error } = await getSupabase().rpc('yay_unlink_profile_v14', { p_room_id: roomId })
  if (error) throw new Error(error.message)
}
