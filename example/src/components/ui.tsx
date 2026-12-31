import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { colors } from '../theme';

export function Screen({
  testID,
  children,
}: {
  testID: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.screen} testID={testID} accessibilityLabel={testID}>
      {children}
    </View>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({ children }: { children: ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

export function Field({
  testID,
  ...props
}: TextInputProps & { testID: string }) {
  return (
    <TextInput
      {...props}
      testID={testID}
      accessibilityLabel={testID}
      placeholderTextColor={colors.muted}
      style={styles.input}
    />
  );
}

export function Button({
  testID,
  title,
  onPress,
  tone = 'accent',
}: {
  testID: string;
  title: string;
  onPress: () => void;
  tone?: 'accent' | 'danger' | 'muted';
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.button,
        tone === 'danger' && styles.danger,
        tone === 'muted' && styles.muted,
      ]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

export function LinkButton({
  testID,
  title,
  onPress,
}: {
  testID: string;
  title: string;
  onPress: () => void;
}) {
  return (
    <Pressable testID={testID} accessibilityLabel={testID} onPress={onPress}>
      <Text style={styles.link}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: 20,
    paddingTop: 64,
    paddingBottom: 24,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
  },
  body: {
    color: colors.muted,
    fontSize: 16,
    marginBottom: 16,
  },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  button: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  danger: {
    backgroundColor: colors.danger,
  },
  muted: {
    backgroundColor: colors.card,
  },
  buttonText: {
    color: '#082f49',
    fontWeight: '700',
    fontSize: 16,
  },
  link: {
    color: colors.accent,
    textAlign: 'center',
    marginTop: 8,
    fontSize: 15,
  },
});
