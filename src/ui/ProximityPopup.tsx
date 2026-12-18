import { Image, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Speech from 'expo-speech';
import type { TriggeredMemoryPopup } from '../features/proximity';
import { AudioClip } from './AudioClip';
import { Body, Button, Icon, Title } from './controls';
import { entryDate, photoUri } from './entries';
import { useTheme } from './theme';

export function ProximityPopup({
  popup,
  onDismiss,
}: {
  popup: TriggeredMemoryPopup | null;
  onDismiss: () => void;
}) {
  const theme = useTheme();
  if (!popup) return null;

  const { entry, deviceName } = popup;
  const detail = entry.detail === entry.title ? '' : entry.detail;

  function handleDismiss() {
    void Speech.stop();
    onDismiss();
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        // Intentionally require explicit user dismissal via the Dismiss button
      }}
    >
      <View style={styles.backdrop}>
        <View
          accessibilityViewIsModal
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              shadowColor: theme.shadowColor,
            },
          ]}
        >
          <View style={[styles.badge, { backgroundColor: theme.peach }]}>
            <Icon name="bluetooth" size={16} color={theme.accent} />
            <Text style={[styles.badgeText, { color: theme.accent }]} numberOfLines={1}>
              Near {deviceName}
            </Text>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <Body>
              {entry.kind} · {entryDate(entry)}
            </Body>
            <Title>{entry.title}</Title>
            {entry.photo ? (
              <Image
                source={{ uri: photoUri(entry.photo) }}
                accessibilityLabel={'Photo for ' + entry.title}
                style={[styles.photo, { backgroundColor: theme.peach }]}
              />
            ) : null}
            {detail ? <Text style={[styles.detail, { color: theme.text }]}>{detail}</Text> : null}
            {entry.audio ? <AudioClip uri={photoUri(entry.audio)} /> : null}
          </ScrollView>

          <View style={styles.actions}>
            <Button
              label="Read aloud"
              icon="volume-medium-outline"
              variant="secondary"
              onPress={async () => {
                await Speech.stop();
                Speech.speak([entry.title, detail].filter(Boolean).join('. '));
              }}
            />
            <Button label="Dismiss" icon="close-circle-outline" onPress={handleDismiss} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '84%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 14,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 14,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    gap: 12,
  },
  photo: {
    width: '100%',
    height: 210,
    borderRadius: 16,
  },
  detail: {
    fontSize: 19,
    lineHeight: 27,
  },
  actions: {
    gap: 10,
    paddingTop: 4,
  },
});
