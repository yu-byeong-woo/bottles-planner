import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import {
  EXPENSE_CATEGORIES,
  categoryColor,
  formatWon,
  parseDate,
  parseNumber,
  shiftMonth,
  todayYmd,
} from '../utils/date';

export const MoneyPage: React.FC = () => {
  const {
    config,
    yearData,
    addIncome,
    deleteIncome,
    addBill,
    deleteBill,
    toggleBillPaid,
    addExpense,
    deleteExpense,
  } = usePlanner();

  const today = todayYmd();
  const [mon, setMon] = useState(() => today.slice(0, 7));

  const [expAmt, setExpAmt] = useState('');
  const [expMemo, setExpMemo] = useState('');
  const [expDate, setExpDate] = useState(today);
  const [expCat, setExpCat] = useState(EXPENSE_CATEGORIES[0][0]);

  const [incName, setIncName] = useState('');
  const [incAmt, setIncAmt] = useState('');

  const [billName, setBillName] = useState('');
  const [billAmt, setBillAmt] = useState('');
  const [billDue, setBillDue] = useState('1');
  const [billCat, setBillCat] = useState('기타');

  const [y, m] = mon.split('-').map(Number);
  const paidMap = yearData.paidBills[mon] || {};
  const exps = yearData.expenses
    .filter((e) => e.date.startsWith(mon))
    .sort((a, b) => b.date.localeCompare(a.date));

  const incTotal = config.incomes.reduce((s, i) => s + i.amount, 0);
  const billTotal = config.bills.reduce((s, b) => s + b.amount, 0);
  const expTotal = exps.reduce((s, e) => s + e.amount, 0);
  const spent = billTotal + expTotal;
  const left = incTotal - spent;

  const byCat = EXPENSE_CATEGORIES.map(([cat, col]) => {
    const val =
      config.bills.filter((b) => b.cat === cat).reduce((s, b) => s + b.amount, 0) +
      exps.filter((e) => e.cat === cat).reduce((s, e) => s + e.amount, 0);
    return { cat, col, val };
  })
    .filter((x) => x.val > 0)
    .sort((a, b) => b.val - a.val);

  return (
    <>
      <div className="wkbar" style={{ marginBottom: 14 }}>
        <button className="icon-nav" onClick={() => setMon(shiftMonth(mon, -1))} aria-label="이전 달">
          <ChevronLeft size={16} />
        </button>
        <h1 style={{ margin: '0 6px', fontSize: 24, fontWeight: 800 }}>
          {y}년 {m}월 가계부
        </h1>
        <button className="icon-nav" onClick={() => setMon(shiftMonth(mon, 1))} aria-label="다음 달">
          <ChevronRight size={16} />
        </button>
      </div>

      {/* 요약 히어로 */}
      <section className="card hero-card" style={{ gridTemplateColumns: '1fr 1.6fr' }}>
        <div>
          <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>
            이번 달 남은 돈
          </span>
          <div className={`big-pct ${left < 0 ? 'red' : ''}`} style={{ margin: '6px 0' }}>
            {formatWon(left)}
          </div>
          <span className="muted" style={{ fontSize: 13 }}>
            수입 {formatWon(incTotal)} − 지출 {formatWon(spent)}
          </span>
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          <div className="grid-3">
            <div className="card" style={{ padding: 12 }}>
              <small className="muted">수입</small>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{formatWon(incTotal)}</div>
            </div>
            <div className="card" style={{ padding: 12 }}>
              <small className="muted">고정 지출</small>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{formatWon(billTotal)}</div>
            </div>
            <div className="card" style={{ padding: 12 }}>
              <small className="muted">변동 지출</small>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{formatWon(expTotal)}</div>
            </div>
          </div>

          <div
            style={{
              height: 12,
              borderRadius: 999,
              background: 'var(--surface-subtle)',
              overflow: 'hidden',
              display: 'flex',
            }}
          >
            {byCat.map((c) => (
              <div
                key={c.cat}
                style={{
                  width: `${(c.val / Math.max(incTotal, spent, 1)) * 100}%`,
                  background: c.col,
                }}
                title={`${c.cat} ${formatWon(c.val)}`}
              />
            ))}
          </div>
        </div>
      </section>

      <div className="grid-3">
        {/* 변동 지출 */}
        <section className="card">
          <div className="card-head">
            <h2>지출 기록</h2>
            <span className="cnt">{formatWon(expTotal)}</span>
          </div>
          <form
            className="inline-form"
            style={{ marginTop: 0, marginBottom: 10 }}
            onSubmit={(e) => {
              e.preventDefault();
              const amt = parseNumber(expAmt);
              if (!amt) return;
              addExpense({
                date: expDate,
                amount: amt,
                cat: expCat,
                memo: expMemo.trim(),
              });
              setExpAmt('');
              setExpMemo('');
            }}
          >
            <input
              className="input"
              inputMode="numeric"
              placeholder="금액"
              value={expAmt}
              onChange={(e) => setExpAmt(e.target.value)}
              required
            />
            <input
              className="input"
              placeholder="내용 (선택)"
              value={expMemo}
              onChange={(e) => setExpMemo(e.target.value)}
            />
            <input
              type="date"
              className="input"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              required
            />
            <select
              className="select"
              value={expCat}
              onChange={(e) => setExpCat(e.target.value)}
            >
              {EXPENSE_CATEGORIES.map(([c]) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button className="btn-primary">기록</button>
          </form>

          {exps.length === 0 ? (
            <p className="empty-msg">이번 달 변동 지출이 없습니다.</p>
          ) : (
            exps.map((e) => (
              <div className="list-row" key={e.id}>
                <span className="time-col">
                  {parseDate(e.date).getMonth() + 1}/{parseDate(e.date).getDate()}
                </span>
                <div className="row-body">
                  <span className="row-title">{e.memo || e.cat}</span>
                  <span className="row-sub">
                    <span style={{ color: categoryColor(e.cat) }}>●</span> {e.cat}
                  </span>
                </div>
                <strong style={{ fontSize: 13.5 }}>{formatWon(e.amount)}</strong>
                <button className="del-btn" onClick={() => deleteExpense(e.id)} aria-label="삭제">
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </section>

        {/* 고정 지출 */}
        <section className="card">
          <div className="card-head">
            <h2>매달 나가는 돈</h2>
            <span className="cnt">
              {config.bills.filter((b) => paidMap[b.id]).length}/{config.bills.length} 납부
            </span>
          </div>
          {config.bills
            .slice()
            .sort((a, b) => a.due - b.due)
            .map((b) => (
              <div className="list-row" key={b.id}>
                <button
                  className={`ck-btn ${paidMap[b.id] ? 'checked' : ''}`}
                  onClick={() => toggleBillPaid(mon, b.id)}
                  aria-label="납부 체크"
                />
                <div className={`row-body ${paidMap[b.id] ? 'done' : ''}`}>
                  <span className="row-title">{b.name}</span>
                  <span className="row-sub">
                    {b.cat} · 매월 {b.due}일
                  </span>
                </div>
                <strong style={{ fontSize: 13.5 }}>{formatWon(b.amount)}</strong>
                <button className="del-btn" onClick={() => deleteBill(b.id)} aria-label="삭제">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}

          <form
            className="inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const amt = parseNumber(billAmt);
              if (!billName.trim() || !amt) return;
              addBill({
                name: billName.trim(),
                amount: amt,
                due: Math.min(31, Math.max(1, Number(billDue) || 1)),
                cat: billCat,
              });
              setBillName('');
              setBillAmt('');
            }}
          >
            <input
              className="input"
              placeholder="고정 지출명"
              value={billName}
              onChange={(e) => setBillName(e.target.value)}
              required
            />
            <input
              className="input"
              inputMode="numeric"
              placeholder="금액"
              value={billAmt}
              onChange={(e) => setBillAmt(e.target.value)}
              required
            />
            <input
              type="number"
              min={1}
              max={31}
              className="input"
              style={{ flex: '0 0 64px' }}
              value={billDue}
              onChange={(e) => setBillDue(e.target.value)}
            />
            <select
              className="select"
              value={billCat}
              onChange={(e) => setBillCat(e.target.value)}
            >
              {EXPENSE_CATEGORIES.map(([c]) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button className="btn-primary">추가</button>
          </form>
        </section>

        {/* 수입 & 카테고리 */}
        <div className="col-stack">
          <section className="card">
            <div className="card-head">
              <h2>수입</h2>
              <span className="cnt">{formatWon(incTotal)}</span>
            </div>
            {config.incomes.map((i) => (
              <div className="list-row" key={i.id}>
                <div className="row-body">
                  <span className="row-title">{i.name}</span>
                </div>
                <strong style={{ fontSize: 13.5 }}>{formatWon(i.amount)}</strong>
                <button className="del-btn" onClick={() => deleteIncome(i.id)} aria-label="삭제">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                const amt = parseNumber(incAmt);
                if (!incName.trim() || !amt) return;
                addIncome(incName.trim(), amt);
                setIncName('');
                setIncAmt('');
              }}
            >
              <input
                className="input"
                placeholder="수입원"
                value={incName}
                onChange={(e) => setIncName(e.target.value)}
                required
              />
              <input
                className="input"
                inputMode="numeric"
                placeholder="금액"
                value={incAmt}
                onChange={(e) => setIncAmt(e.target.value)}
                required
              />
              <button className="btn-primary">추가</button>
            </form>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>카테고리별 지출</h2>
            </div>
            {byCat.length === 0 ? (
              <p className="empty-msg">지출 내역이 없습니다.</p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {byCat.map((c) => {
                  const pct = Math.round((c.val / Math.max(spent, 1)) * 100);
                  return (
                    <div key={c.cat} style={{ fontSize: 13.5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span>
                          <span style={{ color: c.col }}>●</span> {c.cat}
                        </span>
                        <span className="cnt">
                          {formatWon(c.val)} · {pct}%
                        </span>
                      </div>
                      <div
                        style={{
                          height: 6,
                          borderRadius: 999,
                          background: 'var(--surface-subtle)',
                          overflow: 'hidden',
                        }}
                      >
                        <div style={{ width: `${pct}%`, height: '100%', background: c.col }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
};
