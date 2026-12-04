import { useRef, useState, type PointerEvent } from 'react';
import type { Task } from '../types';
import { useStore } from '../store';
import { dayKey, friendlyDue } from '../logic/dates';
import { repeatLabel } from '../logic/recurrence';

const THRESHOLD = 90;
export const PRIO_COLOR = { low: 'var(--low)', medium: 'var(--medium)', high: 'var(--high)' } as const;

export function TaskItem({ task, index = 0 }: { task: Task; index?: number }) {
  const { state, toggleComplete, deleteTask, setOpenTaskId } = useStore();
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<'left' | 'right' | null>(null);
  const [popped, setPopped] = useState(false);
  const g = useRef({ x: 0, y: 0, mode: 'idle' as 'idle' | 'h' | 'v', id: -1, moved: false });

  const cat = state.categories.find((c) => c.id === task.categoryId);
  const overdue = !task.completed && task.due && (task.hasTime ? new Date(task.due) < new Date() : dayKey(new Date(task.due)) < dayKey());
  const subDone = task.subtasks.filter((s) => s.done).length;

  const down = (e: PointerEvent) => {
    if (leaving) return;
    g.current = { x: e.clientX, y: e.clientY, mode: 'idle', id: e.pointerId, moved: false };
  };
  const move = (e: PointerEvent) => {
    const s = g.current;
    if (s.id !== e.pointerId || s.mode === 'v') return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    if (s.mode === 'idle') {
      if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.2) {
        s.mode = 'h';
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } else if (Math.abs(my) > 10) {
        s.mode = 'v';
        return;
      } else return;
    }
    s.moved = true;
    setDx(mx);
  };
  const up = () => {
    const s = g.current;
    s.id = -1;
    if (s.mode !== 'h') {
      s.mode = 'idle';
      return;
    }
    s.mode = 'idle';
    if (dx > THRESHOLD) {
      setLeaving('right');
      setTimeout(() => {
        toggleComplete(task.id);
        setLeaving(null);
        setDx(0);
      }, 230);
    } else if (dx < -THRESHOLD) {
      setLeaving('left');
      setTimeout(() => deleteTask(task.id), 230);
    } else setDx(0);
  };

  const onCheck = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!task.completed) {
      setPopped(true);
      setTimeout(() => {
        toggleComplete(task.id);
        setPopped(false);
      }, 260);
    } else toggleComplete(task.id);
  };

  const done = task.completed || popped;

  return (
    <div className="swipe" style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}>
      {dx !== 0 && (
        <div className={`swipe-bg ${dx > 0 ? 'right' : 'left'}`}>
          {dx > 0 ? <span>{task.completed ? '↩️ Undo done' : '✅ Done'}</span> : <span>🗑️ Delete</span>}
        </div>
      )}
      <div
        className={`task ${task.completed ? 'done' : ''} ${leaving ? 'leaving-' + leaving : ''}`}
        style={{
          ['--prio' as string]: PRIO_COLOR[task.priority],
          transform: dx ? `translateX(${dx}px) rotate(${dx / 60}deg)` : undefined,
          transition: g.current.mode === 'h' ? 'none' : 'transform 0.25s ease',
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={() => {
          if (!g.current.moved) setOpenTaskId(task.id);
          g.current.moved = false;
        }}
      >
        <button className={`check ${done ? 'on' : ''}`} onClick={onCheck} aria-label={task.completed ? 'Mark not done' : 'Mark done'}>
          {done ? '✓' : ''}
        </button>
        <div className="t-body">
          <div className="t-title">{task.title}</div>
          {(cat || task.due || task.reminderAt || task.repeat.kind !== 'none' || task.subtasks.length > 0 || task.notes) && (
            <div className="t-meta">
              {cat && (
                <span className="tag cat" style={{ ['--tc' as string]: cat.color }}>
                  {cat.emoji} {cat.name}
                </span>
              )}
              {task.due && <span className={`tag ${overdue ? 'late' : ''}`}>📅 {friendlyDue(task.due, task.hasTime)}</span>}
              {task.reminderAt && !task.completed && new Date(task.reminderAt) > new Date() && <span className="tag">🔔</span>}
              {task.repeat.kind !== 'none' && <span className="tag">🔁 {repeatLabel(task.repeat)}</span>}
              {task.subtasks.length > 0 && (
                <span className="tag">
                  ☑️ {subDone}/{task.subtasks.length}
                </span>
              )}
              {task.notes && <span className="tag">📝</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
