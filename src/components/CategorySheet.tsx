import { useState } from 'react';
import { useStore } from '../store';
import { Sheet } from './ui';

const EMOJIS = ['🎯', '🏠', '💡', '🎮', '🎵', '✈️', '🐶', '🌱', '💰', '🍳', '🧘', '⚽', '🎨', '👶', '🚗', '❤️', '📞', '🧹', '🎁', '💊', '📷', '🛠️', '🌍', '⭐'];
const COLORS = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#ec4899', '#64748b'];

export function CategorySheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (id: string) => void }) {
  const { addCategory, showSnack } = useStore();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [color, setColor] = useState(COLORS[8]);

  const create = () => {
    const n = name.trim();
    if (!n) return showSnack('Name your category first ✏️');
    const c = addCategory({ name: n, emoji, color });
    onCreated?.(c.id);
    setName('');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose}>
      <h2>New category</h2>
      <div className="field">
        <div className="row">
          <div className="icon-btn" style={{ background: color, fontSize: 24, width: 52, height: 52, borderRadius: 16 }}>
            {emoji}
          </div>
          <input className="input" placeholder="e.g. Hobbies" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
        </div>
      </div>
      <div className="field">
        <span className="field-label">Emoji</span>
        <div className="emoji-pick">
          {EMOJIS.map((e) => (
            <button key={e} className={e === emoji ? 'on' : ''} onClick={() => setEmoji(e)}>
              {e}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span className="field-label">Color</span>
        <div className="color-pick">
          {COLORS.map((c) => (
            <button key={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />
          ))}
        </div>
      </div>
      <button className="btn primary block" onClick={create}>
        Create category
      </button>
    </Sheet>
  );
}
