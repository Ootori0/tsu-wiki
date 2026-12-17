import { getSessionUser } from '../../utils/session'
import { isManager } from '../../utils/permission'

// PCの持ち主が「自分のPCの出品」から変えた価格・在庫の履歴(最新100件。admin/KP のみ)
export default defineEventHandler(async (event) => {
  const db = event.context.cloudflare.env.tsu_wiki_db
  const sessionId = getCookie(event, 'session_id')
  const currentUser = await getSessionUser(db, sessionId ?? '')

  if (!currentUser || !isManager(currentUser.permissions)) {
    throw createError({ statusCode: 403, statusMessage: '管理権限(admin/KP)が必要です' })
  }

  const { results } = await db.prepare('SELECT * FROM shop_item_edits ORDER BY id DESC LIMIT 100').all()
  return results
})
