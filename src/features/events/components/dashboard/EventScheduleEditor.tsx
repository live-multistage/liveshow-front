'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowUp, ArrowDown, Trash2, Plus, X } from 'lucide-react';
import { Button, Input, SimpleCustomSelect } from '@live-show/design-system';
import type { SelectOption } from '@live-show/design-system';
import type { EventScheduleItem, EventScheduleItemInput, ScheduleItemKind } from '@live-show/api-contracts';
import { useEventSchedule } from '../../hooks/use-event-schedule';
import { useReplaceEventScheduleMutation } from '../../mutations/schedule.mutations';
import { useEventLineup } from '@/features/artists';
import { useEventStagesQuery } from '@/features/streams/queries/streams.queries';
import styles from './EventScheduleEditor.module.scss';

const TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;
// Radix Select reserves the empty string for "no value" and rejects an
// Item with value="" — use a sentinel for the "Sem palco" option and
// translate it back to '' at the state boundary.
const NO_STAGE = '__no-stage__';

interface Block {
  tempId: string;
  startTime: string;
  endTime: string;
  kind: ScheduleItemKind;
  artistIds: string[];
  title: string;
  description: string;
  stageIds: string[];
}

let seq = 0;
function nextTempId() {
  seq += 1;
  return `block-${seq}`;
}

function toBlock(item: EventScheduleItem): Block {
  return {
    tempId: item.id ?? nextTempId(),
    startTime: item.startTime,
    endTime: item.endTime ?? '',
    kind: item.kind,
    artistIds: item.artistIds ?? [],
    title: item.title ?? '',
    description: item.description ?? '',
    stageIds: item.stageIds ?? [],
  };
}

function emptyBlock(): Block {
  return {
    tempId: nextTempId(),
    startTime: '',
    endTime: '',
    kind: 'ARTIST',
    artistIds: [],
    title: '',
    description: '',
    stageIds: [],
  };
}

interface BlockErrors {
  startTime?: string;
  endTime?: string;
  artistIds?: string;
  title?: string;
}

function validateBlock(block: Block, t: (key: string) => string): BlockErrors {
  const errors: BlockErrors = {};
  if (!block.startTime) errors.startTime = t('errStartRequired');
  else if (!TIME_RE.test(block.startTime)) errors.startTime = t('errStartInvalid');

  if (block.endTime && !TIME_RE.test(block.endTime)) errors.endTime = t('errEndInvalid');

  if (block.kind === 'ARTIST' && block.artistIds.length === 0) errors.artistIds = t('errArtistRequired');
  if (block.kind === 'SEGMENT' && !block.title.trim()) errors.title = t('errSegmentRequired');

  return errors;
}

function toInput(block: Block): EventScheduleItemInput {
  return {
    startTime: block.startTime,
    endTime: block.endTime || null,
    kind: block.kind,
    artistIds: block.kind === 'ARTIST' ? block.artistIds : [],
    title: block.kind === 'SEGMENT' ? block.title.trim() : null,
    description: block.description.trim() || null,
    stageIds: block.stageIds,
  };
}

// Compact multi-select over a known option set: selected options render as
// removable chips, remaining options are picked from a select that resets
// itself after each pick (remounted via `key` — simpler than wiring a
// separate "add" value into controlled state).
interface ChipMultiSelectProps {
  selectedIds: string[];
  options: SelectOption[];
  onChange: (ids: string[]) => void;
  addPlaceholder: string;
  selectAllLabel?: string;
}

function ChipMultiSelect({ selectedIds, options, onChange, addPlaceholder, selectAllLabel }: ChipMultiSelectProps) {
  const [addKey, setAddKey] = useState(0);
  const selected = options.filter((opt) => selectedIds.includes(opt.value));
  const remaining = options.filter((opt) => !selectedIds.includes(opt.value));

  function addId(id: string) {
    onChange([...selectedIds, id]);
    setAddKey((k) => k + 1);
  }

  function removeId(id: string) {
    onChange(selectedIds.filter((v) => v !== id));
  }

  return (
    <div className={styles.chipMultiSelect}>
      {(selected.length > 0 || (selectAllLabel && remaining.length > 0)) && (
        <div className={styles.chipMultiSelectChips}>
          {selected.map((opt) => (
            <span key={opt.value} className={styles.chip}>
              {opt.label}
              <button
                type="button"
                onClick={() => removeId(opt.value)}
                className={styles.chipRemove}
                aria-label={`remove ${opt.label}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
          {selectAllLabel && remaining.length > 0 && (
            <button
              type="button"
              className={styles.chipSelectAll}
              onClick={() => onChange(options.map((opt) => opt.value))}
            >
              {selectAllLabel}
            </button>
          )}
        </div>
      )}
      {remaining.length > 0 && (
        <SimpleCustomSelect key={addKey} onValueChange={addId} placeholder={addPlaceholder} options={remaining} />
      )}
    </div>
  );
}

interface Props {
  eventId: string;
}

export function EventScheduleEditor({ eventId }: Props) {
  const t = useTranslations('createEvent.schedule');
  const { data: schedule } = useEventSchedule(eventId);
  const { data: lineup = [] } = useEventLineup(eventId);
  const { stages } = useEventStagesQuery(eventId);
  const replaceMutation = useReplaceEventScheduleMutation(eventId);
  const hasStages = stages.length > 0;

  const [blocks, setBlocks] = useState<Block[]>([]);
  const [dirty, setDirty] = useState(false);

  // Seed local state from the loaded schedule. Depend on `schedule` itself
  // (a stable reference once React Query resolves) — never a `= []` default,
  // which is a fresh array every render and would loop setState → re-render.
  useEffect(() => {
    if (!schedule) return;
    setBlocks(schedule.map(toBlock));
    setDirty(false);
  }, [schedule]);

  // Any invited lineup member the org can schedule (INVITED or ACCEPTED) — only
  // a declined invite is excluded. Matches the backend: waiting for the artist
  // to accept before they can be slotted would block planning.
  const artistOptions: SelectOption[] = lineup
    .filter((item) => item.status !== 'DECLINED')
    .map((item) => ({ value: item.artist.id, label: item.artist.name }));

  const stageOptions: SelectOption[] = stages.map((stage) => ({ value: stage.id, label: stage.name }));

  function updateBlock(tempId: string, patch: Partial<Block>) {
    setBlocks((prev) => prev.map((b) => (b.tempId === tempId ? { ...b, ...patch } : b)));
    setDirty(true);
  }

  function addBlock() {
    setBlocks((prev) => [...prev, emptyBlock()]);
    setDirty(true);
  }

  function removeBlock(tempId: string) {
    setBlocks((prev) => prev.filter((b) => b.tempId !== tempId));
    setDirty(true);
  }

  function moveBlock(index: number, direction: -1 | 1) {
    setBlocks((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setDirty(true);
  }

  function cancel() {
    setBlocks((schedule ?? []).map(toBlock));
    setDirty(false);
  }

  const blockErrors = blocks.map((b) => validateBlock(b, t));
  const pendingCount = blockErrors.filter((e) => Object.keys(e).length > 0).length;
  const canSave = blocks.length > 0 && pendingCount === 0;

  function save() {
    if (!canSave) return;
    replaceMutation.mutate(blocks.map(toInput), { onSuccess: () => setDirty(false) });
  }

  return (
    <div className={styles.section}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>{t('title')}</h2>
          <p className={styles.subtitle}>{t('subtitle')}</p>
        </div>
        <span className={`${styles.dirtyBadge} ${dirty ? styles.dirtyBadgeOn : ''}`}>
          {dirty ? t('dirty') : t('clean')}
        </span>
      </div>

      <div className={styles.list}>
        {blocks.length === 0 && <div className={styles.empty}>{t('empty')}</div>}

        {blocks.map((block, index) => {
          const errors = blockErrors[index];
          return (
            <div key={block.tempId} className={styles.block}>
              <div className={styles.blockTop}>
                <div className={styles.reorder}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={styles.reorderBtn}
                    disabled={index === 0}
                    onClick={() => moveBlock(index, -1)}
                    aria-label="up"
                  >
                    <ArrowUp size={13} />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={styles.reorderBtn}
                    disabled={index === blocks.length - 1}
                    onClick={() => moveBlock(index, 1)}
                    aria-label="down"
                  >
                    <ArrowDown size={13} />
                  </Button>
                </div>
                <span className={styles.blockLabel}>
                  {t('blockLabel')} {String(index + 1).padStart(2, '0')}
                </span>
                <div className={styles.typeToggle}>
                  <button
                    type="button"
                    className={`${styles.typeBtn} ${block.kind === 'ARTIST' ? styles.typeBtnActive : ''}`}
                    onClick={() => updateBlock(block.tempId, { kind: 'ARTIST' })}
                  >
                    {t('typeArtist')}
                  </button>
                  <button
                    type="button"
                    className={`${styles.typeBtn} ${block.kind === 'SEGMENT' ? styles.typeBtnActive : ''}`}
                    onClick={() => updateBlock(block.tempId, { kind: 'SEGMENT' })}
                  >
                    {t('typeSegment')}
                  </button>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={styles.removeBtn}
                  onClick={() => removeBlock(block.tempId)}
                  aria-label="remove"
                >
                  <Trash2 size={14} />
                </Button>
              </div>

              <div className={`${styles.blockGrid} ${hasStages ? styles.blockGridWithStage : ''}`}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>{t('startLabel')} *</label>
                  <Input
                    className={`${styles.timeInput} ${errors.startTime ? styles.inputError : ''}`}
                    placeholder="HH:MM"
                    value={block.startTime}
                    onChange={(e) => updateBlock(block.tempId, { startTime: e.target.value })}
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>{t('endLabel')}</label>
                  <Input
                    className={`${styles.timeInput} ${errors.endTime ? styles.inputError : ''}`}
                    placeholder={t('endPlaceholder')}
                    value={block.endTime}
                    onChange={(e) => updateBlock(block.tempId, { endTime: e.target.value })}
                  />
                </div>
                <div className={styles.field}>
                  {block.kind === 'ARTIST' ? (
                    <>
                      <label className={styles.fieldLabel}>{t('artistLabel')} *</label>
                      <ChipMultiSelect
                        selectedIds={block.artistIds}
                        options={artistOptions}
                        onChange={(artistIds) => updateBlock(block.tempId, { artistIds })}
                        addPlaceholder={t('artistPlaceholder')}
                      />
                    </>
                  ) : (
                    <>
                      <label className={styles.fieldLabel}>{t('segmentLabel')} *</label>
                      <Input
                        value={block.title}
                        placeholder={t('segmentPlaceholder')}
                        onChange={(e) => updateBlock(block.tempId, { title: e.target.value })}
                      />
                    </>
                  )}
                </div>
                {hasStages && block.kind === 'ARTIST' && (
                  <div
                    className={`${styles.field} ${styles.stageField} ${block.stageIds.length > 0 ? styles.stageFieldSelected : ''}`}
                  >
                    <label className={styles.fieldLabel}>{t('stageLabel')}</label>
                    <SimpleCustomSelect
                      value={block.stageIds[0] ?? NO_STAGE}
                      onValueChange={(value) =>
                        updateBlock(block.tempId, { stageIds: value === NO_STAGE ? [] : [value] })
                      }
                      placeholder={t('noStage')}
                      options={[{ value: NO_STAGE, label: t('noStage') }, ...stageOptions]}
                    />
                  </div>
                )}
                {hasStages && block.kind === 'SEGMENT' && (
                  <div
                    className={`${styles.field} ${styles.stageField} ${block.stageIds.length > 0 ? styles.stageFieldSelected : ''}`}
                  >
                    <label className={styles.fieldLabel}>{t('stageLabel')}</label>
                    <ChipMultiSelect
                      selectedIds={block.stageIds}
                      options={stageOptions}
                      onChange={(stageIds) => updateBlock(block.tempId, { stageIds })}
                      addPlaceholder={t('noStage')}
                      selectAllLabel={t('allStages')}
                    />
                  </div>
                )}
              </div>

              <Input
                className={styles.descInput}
                placeholder={t('descPlaceholder')}
                value={block.description}
                onChange={(e) => updateBlock(block.tempId, { description: e.target.value })}
              />

              {(errors.startTime || errors.endTime || errors.artistIds || errors.title) && (
                <p className={styles.blockError}>
                  {errors.startTime ?? errors.endTime ?? errors.artistIds ?? errors.title}
                </p>
              )}
            </div>
          );
        })}

        <Button type="button" variant="outline" size="lg" className={styles.addBlock} onClick={addBlock}>
          <Plus size={14} /> {t('addBlock')}
        </Button>
      </div>

      <div className={styles.footer}>
        {pendingCount > 0 && (
          <span className={styles.pendingLabel}>
            {pendingCount} {t('blockLabel').toUpperCase()}(S) …
          </span>
        )}
        <span className={styles.footerSpacer} />
        <Button type="button" variant="outline" onClick={cancel} disabled={!dirty}>
          {t('cancel')}
        </Button>
        <Button type="button" loading={replaceMutation.isPending} onClick={save} disabled={!canSave || replaceMutation.isPending}>
          {replaceMutation.isPending ? t('saving') : t('save')}
        </Button>
      </div>
    </div>
  );
}
