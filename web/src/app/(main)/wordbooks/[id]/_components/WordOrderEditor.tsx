'use client';

import { useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { wordbookService } from '@/services/wordbookService';
import { WordbookWord } from '@/types';

interface Props {
  wordbookId: number;
  words: WordbookWord[];
  onClose: () => void;
  onSaved: (words: WordbookWord[]) => void;
}

/**
 * 단어장 안의 단어 순서를 바꾸는 전체 화면 편집기.
 * 손잡이(⠿)를 잡고 끌어서 옮기고, "완료"를 눌러야 서버에 저장된다 (취소하면 아무것도 바뀌지 않는다).
 * 평소 목록에서는 드래그가 켜져 있지 않아 스크롤 중 실수로 순서가 바뀌지 않는다.
 */
export default function WordOrderEditor({ wordbookId, words, onClose, onSaved }: Props) {
  const [items, setItems] = useState<WordbookWord[]>(words);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // 손잡이에서만 드래그가 시작되므로 거리 조건만 두면 터치 스크롤과 충돌하지 않는다.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const ids = useMemo(() => items.map((w) => w.word_id), [items]);
  const changed = useMemo(
    () => items.some((w, i) => w.word_id !== words[i]?.word_id),
    [items, words],
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setItems((prev) => {
      const from = prev.findIndex((w) => w.word_id === active.id);
      const to = prev.findIndex((w) => w.word_id === over.id);
      return from < 0 || to < 0 ? prev : arrayMove(prev, from, to);
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const saved = await wordbookService.reorderWords(wordbookId, ids);
      onSaved(saved);
    } catch {
      setError('순서를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (changed && !window.confirm('바꾼 순서를 저장하지 않고 닫을까요?')) return;
    onClose();
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-gray-50 dark:bg-gray-950">
      <div className="flex items-center gap-3 border-b border-gray-100 bg-white px-4 py-3 dark:border-gray-800 dark:bg-gray-900">
        <button
          onClick={handleCancel}
          disabled={saving}
          className="rounded-xl px-3 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-100 disabled:opacity-60 dark:text-gray-400 dark:hover:bg-gray-800"
        >
          취소
        </button>
        <div className="min-w-0 flex-1 text-center">
          <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">단어 순서 바꾸기</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">손잡이를 끌어서 옮기세요</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || !changed}
          className="rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-400 dark:hover:bg-indigo-950/70"
        >
          {saving ? '저장 중...' : '완료'}
        </button>
      </div>

      {error && (
        <p className="bg-red-50 px-4 py-2 text-center text-xs text-red-500 dark:bg-red-950/30 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ul className="mx-auto max-w-2xl space-y-2">
              {items.map((w, index) => (
                <SortableWordRow key={w.word_id} word={w} position={index + 1} disabled={saving} />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}

function SortableWordRow({
  word,
  position,
  disabled,
}: {
  word: WordbookWord;
  position: number;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: word.word_id,
    disabled,
  });
  const meaning = word.word?.meanings?.[0];

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-2xl border bg-white px-3 py-2.5 dark:bg-gray-900 ${
        isDragging
          ? 'relative z-10 border-indigo-300 shadow-lg dark:border-indigo-700'
          : 'border-gray-100 dark:border-gray-800'
      }`}
    >
      <button
        {...attributes}
        {...listeners}
        style={{ touchAction: 'none' }}
        className="flex h-10 w-8 flex-shrink-0 cursor-grab items-center justify-center text-gray-300 active:cursor-grabbing dark:text-gray-600"
        aria-label={`${word.word?.word ?? ''} 순서 변경`}
      >
        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
          <circle cx="9" cy="6" r="1.5" />
          <circle cx="15" cy="6" r="1.5" />
          <circle cx="9" cy="12" r="1.5" />
          <circle cx="15" cy="12" r="1.5" />
          <circle cx="9" cy="18" r="1.5" />
          <circle cx="15" cy="18" r="1.5" />
        </svg>
      </button>
      <span className="w-6 flex-shrink-0 text-center text-xs font-semibold text-gray-400 dark:text-gray-500">
        {position}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-gray-900 dark:text-gray-100">{word.word?.word}</p>
        {meaning && (
          <p className="truncate text-xs text-gray-500 dark:text-gray-400">
            {meaning.partOfSpeech ? `${meaning.partOfSpeech} ` : ''}
            {meaning.korean}
          </p>
        )}
      </div>
    </li>
  );
}
