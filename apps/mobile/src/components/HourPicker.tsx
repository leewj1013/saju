import { Pressable, ScrollView, Text } from 'react-native';
import { Sheet } from './ui';
import { st } from './inputStyles';
import type { hourSlots } from '../lib/birth';

type Slot = ReturnType<typeof hourSlots>[number];
export function HourPicker({ visible, onClose, slots, selectedSlot, onSelect }: {
  visible: boolean; onClose: () => void; slots: Slot[]; selectedSlot?: Slot; onSelect: (slot: Slot) => void;
}) {
  return (
      <Sheet visible={visible} title="태어난 시간대" onClose={onClose}>
        <Text style={st.helper}>
          출생일과 지역에 맞춘 시간대입니다. 선택하면 구간의 가운데 시각이 입력됩니다.
        </Text>
        <ScrollView>
          {slots.map(slot => (
            <Pressable
              key={slot.label} style={st.listItem} accessibilityRole="button" accessibilityState={{ selected: selectedSlot?.label === slot.label }}
              onPress={() => onSelect(slot)}
            >
              <Text style={st.listText}>{slot.label} <Text style={st.hanja}>{slot.hanja}</Text></Text>
              <Text style={[st.helper, st.tabular]}>{slot.range}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </Sheet>
  );
}
