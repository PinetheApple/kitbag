import { pickerRows } from '@kitbag/core-design';
import { Fragment, useMemo, type Key, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  filler: { flex: 1 },
});

export interface PaddedRowsProps<T> {
  readonly items: readonly T[];
  readonly columns: number;
  readonly gap: number;
  readonly keyOf: (item: T) => Key;
  readonly renderItem: (item: T) => ReactNode;
}

export function PaddedRows<T>({
  items,
  columns,
  gap,
  keyOf,
  renderItem,
}: PaddedRowsProps<T>) {
  const row = useMemo(() => [styles.row, { gap }], [gap]);
  return (
    <>
      {pickerRows(items, columns).map((slots, r) => (
        <View key={r} style={row}>
          {slots.map((item, c) =>
            item === undefined ? (
              <View key={`filler-${String(c)}`} style={styles.filler} />
            ) : (
              <Fragment key={keyOf(item)}>{renderItem(item)}</Fragment>
            ),
          )}
        </View>
      ))}
    </>
  );
}
