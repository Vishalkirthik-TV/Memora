import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Speech from 'expo-speech';
import { Body, IconButton, Section } from '../../ui/controls';
import { useTheme } from '../../ui/theme';

export function PuzzleStage({ level, total, title, instruction, children }: {
  level: number; total: number; title: string; instruction: string; children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.layout}>
      <View style={[styles.header, { backgroundColor: theme.surface, borderColor: theme.line }]}>
        <View style={styles.toolbar}>
          <View style={styles.heading}>
            <Body>Level {level + 1} of {total}</Body>
            <Section>{title}</Section>
          </View>
          <IconButton label="Listen to instructions" icon="volume-medium-outline" onPress={async () => {
            await Speech.stop();
            Speech.speak(title + '. ' + instruction);
          }} />
        </View>
        <Body>{instruction}</Body>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  layout: { gap: 13 },
  header: { gap: 6, padding: 14, borderRadius: 21, borderWidth: 1 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heading: { flex: 1, gap: 3 },
});
