import { decodeProtectedHeader } from 'jose'

export const validOrnament = value => Number.isInteger(value) && value >= 0 && value <= 26

export const maxHeader = 1500
// SQL verifies the owner key before returning a private view. Never include
// even the encrypted sender label in public views or link previews.
const view = `select mytree_private.mytree('view', $1::jsonb) as data,
  (select jsonb_object_agg(id, split_part(envelope, '.', 1))
     from mytree_private.messages where tree_code = ($1::jsonb ->> 'code')) as headers`

export async function queryTree(db, operation, payload) {
  const json = JSON.stringify(payload)
  if (operation !== 'view') {
    const result = await db.query('select mytree_private.mytree($1::text, $2::jsonb) as data', [operation, json])
    return result.rows[0].data
  }
  const { rows } = await db.query(view, [json])
  const { data, headers } = rows[0]
  for (const item of data.items) {
    const encoded = headers?.[item.id]
    if (!encoded || encoded.length > maxHeader) continue
    try {
      const { ornament, sender } = decodeProtectedHeader({ protected: encoded })
      if (validOrnament(ornament)) item.ornament = ornament
      if (payload.key && typeof sender === 'string' && sender.length <= 800) item.sender = sender
    } catch { /* A damaged header should not prevent loading the whole tree. */ }
  }
  return data
}
