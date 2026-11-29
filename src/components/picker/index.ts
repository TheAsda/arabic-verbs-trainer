/**
 * Public surface of the Morphological Picker (`Конструктор`) — ticket 16.
 *
 * The drill screen (ticket 19) composes: `MorphologicalPicker` for the
 * interactive slots + live preview, `validatePickerAttempt` /
 * `isSelectionComplete` on submit, and `PickerFeedback` (bundled in the
 * picker via the `feedback` prop) for the reveal banner.
 */

export {
  MorphologicalPicker,
  type MorphologicalPickerProps,
} from './MorphologicalPicker';
export {
  PickerFeedback,
  type PickerFeedbackProps,
} from './PickerFeedback';
export {
  PickerPreview,
  type PickerPreviewProps,
  type PickerPreviewState,
} from './PickerPreview';
export {
  PickerTile,
  type PickerTileProps,
  type PickerTileState,
} from './PickerTile';
export {
  createEmptySelection,
  EMPTY_OPTION,
  EMPTY_TILE_SUBTITLE,
  EMPTY_TILE_SYMBOL,
  getPickerSlotOptions,
  isSelectionComplete,
  PICKER_SLOT_KEYS,
  PICKER_SLOTS,
  slotResultFor,
  targetMorphemeFor,
  validatePickerAttempt,
  type PickerAttemptResult,
  type PickerFeedbackModel,
  type PickerSelection,
  type PickerSlotDefinition,
  type PickerSlotKey,
  type PickerSlotOptions,
  type ResolvedPickerSelection,
} from './pickerModel';
