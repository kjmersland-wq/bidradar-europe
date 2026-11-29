// NoticeRepository: the only code that talks to D1 about notices.
export interface NoticeRow {
  source_id: string; source_record_id: string; notice_type: string | null; country: string | null;
  buyer_name: string | null; title: string | null; cpv: string[]; estimated_value_minor: number | null;
  currency: string | null; published_at: string | null; deadline_at: string | null;
  source_url: string | null; content_hash: string; raw_key: string | null;
}

export async function upsertNotices(db: D1Database, rows: NoticeRow[]): Promise<number> {
  if (!rows.length) return 0;
  const stmt = db.prepare(
    `INSERT INTO notices (id, source_id, source_record_id, notice_type, country, buyer_name, title, cpv,
       estimated_value_minor, currency, published_at, deadline_at, source_url, content_hash, raw_key)
     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15)
     ON CONFLICT(source_id, source_record_id) DO UPDATE SET
       notice_type=excluded.notice_type, country=excluded.country, buyer_name=excluded.buyer_name,
       title=excluded.title, cpv=excluded.cpv, estimated_value_minor=excluded.estimated_value_minor,
       currency=excluded.currency, published_at=excluded.published_at, deadline_at=excluded.deadline_at,
       source_url=excluded.source_url, content_hash=excluded.content_hash, raw_key=excluded.raw_key
     WHERE notices.content_hash <> excluded.content_hash`);
  // 15 bound params per row; D1 allows 100 per query and 50 queries per invocation: batch by statement.
  const batch = rows.map((r) => stmt.bind(crypto.randomUUID(), r.source_id, r.source_record_id, r.notice_type,
    r.country, r.buyer_name, r.title, JSON.stringify(r.cpv), r.estimated_value_minor, r.currency,
    r.published_at, r.deadline_at, r.source_url, r.content_hash, r.raw_key));
  let n = 0;
  for (let i = 0; i < batch.length; i += 40) { await db.batch(batch.slice(i, i + 40)); n += batch.slice(i, i + 40).length; }
  return n;
}
