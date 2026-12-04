import { useState } from 'react';
import { useStore } from '../store';
import { addDays, dayKey, fromDayKey, WEEKDAYS_SHORT } from '../logic/dates';
import { levelInfo, liveStreak } from '../logic/game';

export function StatsScreen() {
  const { state } = useStore();
  const [range, setRange] = useState<7 | 30>(7);
  const by = state.stats.byDay;

  const days = Array.from({ length: range }, (_, i) => addDays(new Date(), i - range + 1));
  const values = days.map((d) => by[dayKey(d)] || 0);
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);

  // most productive weekday (all time)
  const weekday = [0, 0, 0, 0, 0, 0, 0];
  let bestDay: [string, number] | null = null;
  for (const [k, v] of Object.entries(by)) {
    if (v <= 0) continue;
    weekday[fromDayKey(k).getDay()] += v;
    if (!bestDay || v > bestDay[1]) bestDay = [k, v];
  }
  const topWd = weekday.some((x) => x > 0) ? weekday.indexOf(Math.max(...weekday)) : -1;
  const wdNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const open = state.tasks.filter((t) => !t.completed).length;
  const lvl = levelInfo(state.xp);

  // completed by category
  const catCounts = state.categories
    .map((c) => ({ c, n: state.tasks.filter((t) => t.completed && t.categoryId === c.id).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const catMax = Math.max(1, ...catCounts.map((x) => x.n));

  return (
    <div className="screen">
      <div className="screen-title">
        Your stats <span>📊</span>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <span className="e">✅</span>
          <div className="v">{state.stats.totalCompleted}</div>
          <div className="l">Tasks done</div>
        </div>
        <div className="stat">
          <span className="e flame">🔥</span>
          <div className="v">{liveStreak(state)}</div>
          <div className="l">Current streak</div>
        </div>
        <div className="stat">
          <span className="e">🏅</span>
          <div className="v">{state.streak.best}</div>
          <div className="l">Best streak</div>
        </div>
        <div className="stat">
          <span className="e">⭐</span>
          <div className="v">{lvl.level}</div>
          <div className="l">{state.xp} XP total</div>
        </div>
        <div className="stat">
          <span className="e">🧊</span>
          <div className="v">{state.streak.freezes}</div>
          <div className="l">Streak freezes</div>
        </div>
        <div className="stat">
          <span className="e">📝</span>
          <div className="v">{open}</div>
          <div className="l">Still to do</div>
        </div>
      </div>

      <div className="card">
        <div className="row">
          <strong style={{ fontSize: 17 }}>Tasks completed</strong>
          <span className="spacer" />
          <div className="segments" style={{ margin: 0, boxShadow: 'none', background: 'var(--card2)' }}>
            <button className={range === 7 ? 'on' : ''} onClick={() => setRange(7)} style={{ padding: '6px 12px' }}>
              7d
            </button>
            <button className={range === 30 ? 'on' : ''} onClick={() => setRange(30)} style={{ padding: '6px 12px' }}>
              30d
            </button>
          </div>
        </div>
        <div className="muted" style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>
          {total} in the last {range} days · avg {(total / range).toFixed(1)}/day
        </div>
        <div className="bars" style={{ gap: range === 30 ? 2 : 6 }}>
          {days.map((d, i) => {
            const v = values[i];
            const showLabel = range === 7 || i % 5 === 4 || i === range - 1;
            return (
              <div className="bar-col" key={i}>
                <div className="bar-wrap">
                  <div className={`bar ${v === 0 ? 'zero' : ''}`} style={{ height: `${(v / max) * 100}%` }}>
                    {v > 0 && (range === 7 || v === max) && <span className="bv">{v}</span>}
                  </div>
                </div>
                <span className="bl">{showLabel ? (range === 7 ? WEEKDAYS_SHORT[d.getDay()] : d.getDate()) : ''}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <strong style={{ fontSize: 17 }}>Highlights</strong>
        <div className="set-row">
          <span className="si">🏆</span>
          <span className="st">
            Most productive day
            <small>{topWd >= 0 ? `You get the most done on ${wdNames[topWd]}s` : 'Complete some tasks to find out!'}</small>
          </span>
        </div>
        <div className="set-row">
          <span className="si">🚀</span>
          <span className="st">
            Best day ever
            <small>
              {bestDay
                ? `${bestDay[1]} tasks on ${fromDayKey(bestDay[0]).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`
                : 'Your record is waiting to be set'}
            </small>
          </span>
        </div>
        <div className="set-row">
          <span className="si">🌈</span>
          <span className="st">
            Perfect days
            <small>{state.stats.perfectDays.length} days with 3+ tasks all done</small>
          </span>
        </div>
      </div>

      {catCounts.length > 0 && (
        <div className="card">
          <strong style={{ fontSize: 17 }}>Done by category</strong>
          {catCounts.map(({ c, n }) => (
            <div key={c.id} style={{ marginTop: 12 }}>
              <div className="row" style={{ fontWeight: 800, fontSize: 14, marginBottom: 5 }}>
                <span>
                  {c.emoji} {c.name}
                </span>
                <span className="spacer" />
                <span className="muted">{n}</span>
              </div>
              <div className="progress">
                <div style={{ width: `${(n / catMax) * 100}%`, background: c.color }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
