// NoticeRepository: the only code that talks to D1 about notices.
export interface NoticeRow {
  source_id: string; source_record_id: string; notice_type: string | null; country: string | null;
  buyer_name: string | null; title: string | null; cpv: string[]; estimated_value_minor: number | null;
  currency: string | null; published_at: string | null; deadline_at: string | null;
  source_url: string | null; content_hash: string; raw_key: string | null;
  awarded_supplier?: string | null; awarded_value_minor?: number | null;
}

export async function upsertNotices(db: D1Database, rows: NoticeRow[]): Promise<number> {
  if (!rows.length) return 0;
  const stmt = db.prepare(
    `INSERT INTO notices (id, source_id, source_record_id, notice_type, country, buyer_name, title, cpv,
       estimated_value_minor, currency, published_at, deadline_at, source_url, content_hash, raw_key, awarded_supplier, awarded_value_minor)
     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17)
     ON CONFLICT(source_id, source_record_id) DO UPDATE SET
       notice_type=excluded.notice_type, country=excluded.country, buyer_name=excluded.buyer_name,
       title=excluded.title, cpv=excluded.cpv, estimated_value_minor=excluded.estimated_value_minor,
       currency=excluded.currency, published_at=excluded.published_at, deadline_at=excluded.deadline_at,
       source_url=excluded.source_url, content_hash=excluded.content_hash, raw_key=excluded.raw_key,
       awarded_supplier=excluded.awarded_supplier, awarded_value_minor=excluded.awarded_value_minor
     WHERE notices.content_hash <> excluded.content_hash`);
  // 17 bound params per row; D1 allows 100 per query and 50 queries per invocation: batch by statement.
  const batch = rows.map((r) => stmt.bind(crypto.randomUUID(), r.source_id, r.source_record_id, r.notice_type,
    r.country, r.buyer_name, r.title, JSON.stringify(r.cpv), r.estimated_value_minor, r.currency,
    r.published_at, r.deadline_at, r.source_url, r.content_hash, r.raw_key, r.awarded_supplier ?? null, r.awarded_value_minor ?? null));
  let n = 0;
  for (let i = 0; i < batch.length; i += 40) { await db.batch(batch.slice(i, i + 40)); n += batch.slice(i, i + 40).length; }
  return n;
}

export interface NoticeFilter { q?: string; country?: string; cpv?: string; cursor?: string; limit?: number }
export interface NoticeListItem { id: string; source_id: string; title: string | null; buyer_name: string | null; country: string | null;
  notice_type: string | null; published_at: string | null; deadline_at: string | null; source_url: string | null }

/** Keyset pagination on (published_at DESC, id DESC). The cursor is "<published_at>|<id>". */
export async function listNotices(db: D1Database, f: NoticeFilter): Promise<{ items: NoticeListItem[]; next_cursor: string | null }> {
  const limit = Math.min(Math.max(f.limit ?? 25, 1), 100);
  const where: string[] = [], args: unknown[] = [];
  const add = (sql: string, v: unknown) => { args.push(v); where.push(sql.replace("?", `?${args.length}`)); };
  if (f.q) { const like = `%${f.q.replace(/[%_\\]/g, (c) => "\\" + c)}%`; args.push(like); where.push(`(title LIKE ?${args.length} ESCAPE '\\' OR buyer_name LIKE ?${args.length} ESCAPE '\\')`); }
  if (f.country) add("country = ?", f.country.toUpperCase());
  if (f.cpv) add("cpv LIKE ?", `%"${f.cpv.replace(/[^0-9]/g, "")}%`);
  if (f.cursor) {
    const [p, id] = f.cursor.split("|");
    if (p && id) { args.push(p, id); where.push(`(published_at < ?${args.length - 1} OR (published_at = ?${args.length - 1} AND id < ?${args.length}))`); }
  }
  args.push(limit + 1);
  const sql = `SELECT id, source_id, title, buyer_name, country, notice_type, published_at, deadline_at, source_url FROM notices
    ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY published_at DESC, id DESC LIMIT ?${args.length}`;
  const rows = (await db.prepare(sql).bind(...args).all<NoticeListItem>()).results;
  const items = rows.slice(0, limit);
  const last = items[items.length - 1];
  return { items, next_cursor: rows.length > limit && last ? `${last.published_at ?? ""}|${last.id}` : null };
}


export interface AnalyticsFilter { country?: string; cpv?: string; since?: string }
function filt(f: AnalyticsFilter, base: string[]) {
  const where = [...base], args: unknown[] = [];
  if (f.country) { args.push(f.country.toUpperCase()); where.push(`country = ?${args.length}`); }
  if (f.cpv) { args.push(`%"${f.cpv.replace(/[^0-9]/g, "")}%`); where.push(`cpv LIKE ?${args.length}`); }
  if (f.since) { args.push(f.since); where.push(`published_at >= ?${args.length}`); }
  return { sql: where.join(" AND "), args };
}

/** Counts only distinct clusters when a notice is linked, so corrections and re-publications are not double counted. */
export async function topBuyers(db: D1Database, f: AnalyticsFilter) {
  const { sql, args } = filt(f, ["buyer_name IS NOT NULL", "(notice_type IN ('contract_notice','award') OR notice_type IS NULL)"]);
  return (await db.prepare(`SELECT buyer_name, country, COUNT(DISTINCT COALESCE(cluster_id, id)) AS procurements, MAX(published_at) AS last_published
    FROM notices WHERE ${sql} GROUP BY buyer_name, country ORDER BY procurements DESC, buyer_name LIMIT 25`).bind(...args).all()).results;
}

export async function topSuppliers(db: D1Database, f: AnalyticsFilter) {
  const { sql, args } = filt(f, ["awarded_supplier IS NOT NULL", "notice_type = 'award'"]);
  return (await db.prepare(`SELECT awarded_supplier AS supplier, COUNT(DISTINCT COALESCE(cluster_id, id)) AS awards,
      SUM(awarded_value_minor) AS total_value_minor, COUNT(awarded_value_minor) AS awards_with_value, MAX(published_at) AS last_award
    FROM notices WHERE ${sql} GROUP BY awarded_supplier ORDER BY awards DESC, supplier LIMIT 25`).bind(...args).all()).results;
}

export async function getNotice(db: D1Database, id: string) {
  const n = await db.prepare(`SELECT id, source_id, source_record_id, cluster_id, notice_type, country, buyer_name, title, cpv, estimated_value_minor, currency,
      published_at, deadline_at, source_url, awarded_supplier, awarded_value_minor FROM notices WHERE id = ?1`).bind(id).first<any>();
  if (!n) return null;
  const history = n.cluster_id ? (await db.prepare(`SELECT id, notice_type, published_at, source_id, source_url FROM notices WHERE cluster_id = ?1 AND id <> ?2 ORDER BY published_at`).bind(n.cluster_id, id).all()).results : [];
  const buyer = n.buyer_name ? (await db.prepare(`SELECT COUNT(DISTINCT COALESCE(cluster_id, id)) AS procurements FROM notices WHERE buyer_name = ?1`).bind(n.buyer_name).first<{ procurements: number }>()) : null;
  return { ...n, cpv: JSON.parse(n.cpv), history, buyer_procurements: buyer?.procurements ?? null };
}
