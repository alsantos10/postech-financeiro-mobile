import { Picker, type PickerProps } from '@react-native-picker/picker';
import { Platform, StyleSheet } from 'react-native';

const webPickerStyles = StyleSheet.create({
  picker: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    minHeight: 48,
    paddingHorizontal: 10,
    width: '100%',
  },
});

export const StyledPicker = Object.assign(
  function StyledPicker<T>(props: PickerProps<T>) {
    const style =
      Platform.OS === 'web'
        ? [webPickerStyles.picker, props.style]
        : props.style;

    return <Picker {...props} style={style} />;
  },
  { Item: Picker.Item },
);
