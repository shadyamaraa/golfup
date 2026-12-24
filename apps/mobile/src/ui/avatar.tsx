// A member's picture where one is kept (@ubgolf/core/avatar), else their
// initials in the square every screen has drawn so far. The picture is the
// square's own size and corners, so a screen looks the same with or without.
import { Image, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

export function Avatar({ avatar, initials, style, textStyle }: {
  avatar?: string | null; initials: string; style: StyleProp<ViewStyle>; textStyle: StyleProp<TextStyle>;
}) {
  return (
    <View style={[style, s.clip]} aria-hidden>
      {avatar
        ? <Image source={{ uri: avatar }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
        : <Text style={textStyle}>{initials}</Text>}
    </View>
  );
}

const s = StyleSheet.create({ clip: { overflow: 'hidden' } });
