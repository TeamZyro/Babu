// supabase-js hides the Edge Function's JSON error body behind the generic
// "Edge Function returned a non-2xx status code" message. The real response
// is on error.context, so read the server's own error text from there.
export async function functionErrorMessage(error, fallback) {
  try {
    const body = await error?.context?.clone?.().json()
    if (body?.error) return body.error
  } catch {
    // Response was not JSON; fall through to the generic message.
  }
  const message = error?.message || ''
  if (message && !message.includes('non-2xx')) return message
  const status = error?.context?.status
  return status ? `${fallback} (server error ${status})` : fallback
}
