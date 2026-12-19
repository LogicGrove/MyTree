import { decodeProtectedHeader } from 'jose'

export const validOrnament = value => Number.isInteger(value) && value >= 0 && value <= 26

// Keep the stored envelopes and old SQL contract unchanged. Only the public
// preset may be sent to a viewer. The owner authenticates it on decryption.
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
    if (!encoded || encoded.length > 512) continue
    try {
      const { ornament } = decodeProtectedHeader({ protected: encoded })
      if (validOrnament(ornament)) item.ornament = ornament
    } catch { /* A damaged header should not prevent loading the whole tree. */ }
  }
  return data
}
