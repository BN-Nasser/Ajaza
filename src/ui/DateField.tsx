import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Text, View } from 'react-native';
import type { ISODate } from '../engine/dates.ts';
import { formatDate } from '../format.ts';
import { useApp } from '../state/AppContext.tsx';
import { t } from '../i18n/strings.ts';
import { Icon } from './Icon.tsx';
import { colors } from '../theme/colors.ts';
import { font } from '../theme/tokens.ts';
import { Card, Chip, Label, Value, common, useNum, useStyles } from './common.tsx';

function parse(d: ISODate): Date {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day);
}

function toISO(d: Date): ISODate {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function pickDate(value: ISODate, onChange: (v: ISODate) => void) {
  if (Platform.OS === 'android') {
    DateTimePickerAndroid.open({ value: parse(value), mode: 'date', onChange: (_e, d) => d && onChange(toISO(d)) });
  }
}

export function DateField({ label, value, onChange }: { label: string; value: ISODate; onChange(v: ISODate): void }) {
  const { lang } = useApp();
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: parse(value), mode: 'date', onChange: (_e, d) => d && onChange(toISO(d)) });
    }
  };
  return (
    <Card>
      <Label>{label}</Label>
      <View style={common.row}>
        <Value>{formatDate(value, lang)}</Value>
        <Chip label={t(lang, 'edit')} onPress={open} />
      </View>
    </Card>
  );
}

export function NumberStepper({ label, value, onChange, min = 1, max = 365 }: { label: string; value: number; onChange(v: number): void; min?: number; max?: number }) {
  const { lang } = useApp();
  const n = useNum();
  return (
    <Card>
      <Label>{label}</Label>
      <View style={common.gap}>
        <Chip label={<Icon name="minus" color={colors.leave} />} onPress={() => onChange(Math.max(min, value - 1))} />
        <Text style={{ color: colors.text, fontSize: font.heading, fontWeight: '700', minWidth: 80, textAlign: 'center' }}>
          {n(value)} {t(lang, 'daysUnit')}
        </Text>
        <Chip label={<Icon name="plus" color={colors.leave} />} onPress={() => onChange(Math.min(max, value + 1))} />
      </View>
    </Card>
  );
}
