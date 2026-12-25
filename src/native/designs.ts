/**
 * The ten widgets, in one list.
 *
 * The gallery, the pin buttons and the Android side all read this: the id is the design's name,
 * the provider is the class Android knows it by, and the sizes are the cells it is worth placing
 * at. Adding an eleventh means adding a class and a layout and one line here.
 */
export interface WidgetDesign {
  id: string;
  /** The number the gallery prints beside it. */
  num: string;
  nameKey: string;
  questionKey: string;
  /** The cell sizes worth placing this design at, smallest first. */
  sizes: string;
  /** The Android provider class, as requestPinAppWidget wants it. */
  provider: string;
  /** The layout it is drawn in, so the app can say what it looks like before it is placed. */
  preview: 'big' | 'ring' | 'card' | 'next' | 'leaves' | 'periodbar' | 'today' | 'strip' | 'nextleave' | 'number';
}

const PKG = 'expo.modules.ajazanative';

export const WIDGET_DESIGNS: WidgetDesign[] = [
  { id: 'big', num: '01', nameKey: 'wNameBig', questionKey: 'wQBig', sizes: '2×1 · 2×2', provider: `${PKG}.AjazaBigWidget`, preview: 'big' },
  { id: 'ring', num: '02', nameKey: 'wNameRing', questionKey: 'wQRing', sizes: '2×2 · 4×4', provider: `${PKG}.AjazaRingWidget`, preview: 'ring' },
  { id: 'card', num: '03', nameKey: 'wNameCard', questionKey: 'wQCard', sizes: '4×2 · 4×4', provider: `${PKG}.AjazaCardWidget`, preview: 'card' },
  { id: 'next', num: '04', nameKey: 'wNameNext', questionKey: 'wQNext', sizes: '4×1 · 2×2', provider: `${PKG}.AjazaNextWidget`, preview: 'next' },
  { id: 'leaves', num: '05', nameKey: 'wNameLeaves', questionKey: 'wQLeaves', sizes: '2×1 · 2×2', provider: `${PKG}.AjazaLeavesWidget`, preview: 'leaves' },
  { id: 'periodbar', num: '06', nameKey: 'wNamePeriodBar', questionKey: 'wQPeriodBar', sizes: '4×1 · 2×1', provider: `${PKG}.AjazaPeriodBarWidget`, preview: 'periodbar' },
  { id: 'today', num: '07', nameKey: 'wNameToday', questionKey: 'wQToday', sizes: '2×2 · 4×4', provider: `${PKG}.AjazaTodayWidget`, preview: 'today' },
  { id: 'strip', num: '08', nameKey: 'wNameStrip', questionKey: 'wQStrip', sizes: '4×1 · 4×2', provider: `${PKG}.AjazaStripWidget`, preview: 'strip' },
  { id: 'nextleave', num: '09', nameKey: 'wNameNextLeave', questionKey: 'wQNextLeave', sizes: '2×2 · 4×4', provider: `${PKG}.AjazaNextLeaveWidget`, preview: 'nextleave' },
  { id: 'number', num: '10', nameKey: 'wNameNumber', questionKey: 'wQNumber', sizes: '1×1 · 2×1', provider: `${PKG}.AjazaNumberWidget`, preview: 'number' },
];

export const DESIGN_BY_ID = (id: string): WidgetDesign | undefined => WIDGET_DESIGNS.find((d) => d.id === id);
