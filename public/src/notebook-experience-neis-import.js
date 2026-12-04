import { PUBLIC_HOLIDAYS } from './notebook-condolence.js';

const clean = value => String(value ?? '').replace(/\s+/g, '');
/** 나이스 '교외체험학습 신청 목록' 엑셀 행 → 반별 {날짜: [학번]}. 상신취소·미상신·접수취소 제외, 주말·공휴일 제외, from 이전 날짜 제외. */
export function parseNeisExperienceList(rows, { from = '' } = {}) {
  const headerAt = rows.findIndex(row => row?.some(v => clean(v) === '신청서체험기간') && row.some(v => clean(v) === '반'));
  if (headerAt < 0) throw new Error('나이스 교외체험학습 신청 목록 엑셀이 아닙니다(‘신청서 체험기간’ 열을 찾지 못했습니다).');
  const head = rows[headerAt].map(clean), col = name => head.indexOf(name);
  const [grade, cls, num, period, status] = [col('학년'), col('반'), col('번호'), col('신청서체험기간'), col('신청서진행상태')];
  if ([grade, cls, num, period].some(i => i < 0)) throw new Error('학년·반·번호 열을 찾지 못했습니다.');
  const classes = {}, skipped = { cancelled: 0, notSubmitted: 0 };
  let used = 0;
  for (const row of rows.slice(headerAt + 1)) {
    if (!row || !row[period]) continue;
    const progress = clean(row[status]), approval = clean(row[status + 1]);
    if (/접수취소/.test(progress) || /상신취소/.test(approval)) { skipped.cancelled++; continue; }
    if (/미상신/.test(approval)) { skipped.notSubmitted++; continue; }
    const g = Number(row[grade]), c = Number(row[cls]), n = Number(row[num]);
    if (!(g >= 1 && g <= 3 && c >= 1 && c <= 19 && n >= 1 && n <= 99)) continue;
    const m = String(row[period]).match(/(\d{4})\.(\d{2})\.(\d{2}).*?~\s*(\d{4})\.(\d{2})\.(\d{2})/);
    if (!m) continue;
    const start = `${m[1]}-${m[2]}-${m[3]}`, end = `${m[4]}-${m[5]}-${m[6]}`;
    const id = `${g}${String(c).padStart(2, '0')}${String(n).padStart(2, '0')}`, key = `${g}${String(c).padStart(2, '0')}`;
    for (const d = new Date(`${start}T12:00:00Z`); d.toISOString().slice(0, 10) <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const date = d.toISOString().slice(0, 10);
      if ([0, 6].includes(d.getUTCDay()) || PUBLIC_HOLIDAYS.has(date) || (from && date < from)) continue;
      ((classes[key] ||= {})[date] ||= []).includes(id) || classes[key][date].push(id);
    }
    used++;
  }
  return { classes, used, skipped };
}
