import { useState } from 'react';
import {
  Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import {
  type AboutMe, type CareData, type HelpCard,
} from '../../features/care';
import { GroupedCard } from '../../components/ui';
import { Body, Button, Choices, Field, Notice, Section } from '../../ui/controls';
import { QrCode } from '../../ui/QrCode';
import { useTheme } from '../../ui/theme';

type AboutMeStore = {
  data: CareData;
  busy: boolean;
  saveHelp: (help: HelpCard) => Promise<boolean>;
};

const fields: { key: keyof AboutMe; label: string; placeholder: string }[] = [
  { key: 'likes', label: 'What I like', placeholder: 'Gardening, tea, my grandson’s voice' },
  { key: 'fears', label: 'What I fear', placeholder: 'Loud noises, the dark, being rushed' },
  { key: 'calming', label: 'What calms me', placeholder: 'A soft voice, sitting beside me, holding my hand' },
  { key: 'communication', label: 'How to talk to me', placeholder: 'Short sentences. Give me time to answer. Don’t correct me.' },
];

function profileLines(help: HelpCard): [string, string][] {
  return [
    ['Likes', help.about.likes],
    ['Fears', help.about.fears],
    ['Calming', help.about.calming],
    ['Talk to me', help.about.communication],
    ['Medicines', help.medical.medications],
    ['Allergies', help.medical.allergies],
    ['Contact', help.contacts[0]
      ? [help.contacts[0].name, help.contacts[0].phone].filter(Boolean).join(' · ')
      : ''],
  ].filter(([, value]) => value.trim()) as [string, string][];
}

/** Compact plain text for the QR: any camera can read it, offline, with no account. */
function aboutMeText(help: HelpCard) {
  const cap = (value: string) => value.trim().slice(0, 90);
  return [
    `ABOUT ME${help.name ? ` - ${help.name}` : ''}`,
    help.about.likes.trim() ? `Likes: ${cap(help.about.likes)}` : '',
    help.about.fears.trim() ? `Fears: ${cap(help.about.fears)}` : '',
    help.about.calming.trim() ? `Calm me: ${cap(help.about.calming)}` : '',
    help.medical.medications.trim() ? `Medicines: ${cap(help.medical.medications)}` : '',
    help.about.communication.trim() ? `Talk to me: ${cap(help.about.communication)}` : '',
    help.medical.allergies.trim() ? `Allergies: ${cap(help.medical.allergies)}` : '',
    help.contacts[0]?.phone
      ? `Contact: ${help.contacts[0].name} ${help.contacts[0].phone}`.trim()
      : '',
    help.emergencyNumber.trim() ? `Emergency: ${help.emergencyNumber.trim()}` : '',
  ].filter(Boolean).join('\n').slice(0, 900);
}

function AboutField({ label, placeholder, value, onChangeText, editable }: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  editable: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <Field
        accessibilityLabel={label}
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        multiline
        maxLength={300}
        editable={editable}
      />
    </View>
  );
}

export function AboutMeCard({ store }: { store: AboutMeStore }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const { help } = store.data;
  const [draft, setDraft] = useState<AboutMe>();
  const [showCard, setShowCard] = useState(false);
  const lines = profileLines(help);
  const hasContent = Boolean(help.name.trim()) || lines.length > 0;
  const qrSize = Math.min(width - 120, 300);

  return (
    <GroupedCard contentStyle={styles.container}>
      <Section>About me card</Section>

      {draft ? (
        <>
          {fields.map(field => (
            <AboutField
              key={field.key}
              label={field.label}
              placeholder={field.placeholder}
              value={draft[field.key]}
              onChangeText={value => setDraft(current => current && { ...current, [field.key]: value })}
              editable={!store.busy}
            />
          ))}
          <Body>Medicines and allergies come from your Medical ID above.</Body>
          <Choices>
            <Button
              label="Save card"
              icon="checkmark"
              disabled={store.busy}
              onPress={async () => {
                if (await store.saveHelp({ ...help, about: draft })) setDraft(undefined);
              }}
            />
            <Button label="Cancel" variant="secondary" disabled={store.busy}
              onPress={() => setDraft(undefined)} />
          </Choices>
        </>
      ) : (
        <>
          {hasContent ? (
            <>
              {help.name ? <Section>{help.name}</Section> : null}
              {lines.slice(0, 4).map(([label, value]) => (
                <View key={label} style={styles.line}>
                  <Text style={[styles.lineLabel, { color: theme.muted }]}>{label}</Text>
                  <Text style={[styles.lineValue, { color: theme.text }]} numberOfLines={2}>{value}</Text>
                </View>
              ))}
              <Body>
                A one-page profile for a caregiver or ER staff: what you like, what worries you,
                how to calm you, medicines, and how to talk to you.
              </Body>
            </>
          ) : (
            <Body>
              Make a one-page card for a caregiver or ER staff: what you like, what worries you,
              how to calm you, and how to talk to you.
            </Body>
          )}
          <Choices>
            <Button
              label="Edit card"
              icon="create-outline"
              variant="secondary"
              onPress={() => setDraft({ ...help.about })}
            />
            <Button
              label="Show QR card"
              icon="qr-code-outline"
              disabled={!hasContent}
              onPress={() => setShowCard(true)}
            />
          </Choices>
        </>
      )}

      <Modal
        visible={showCard}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCard(false)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.cardBorder }]}>
            <ScrollView contentContainerStyle={styles.sheetContent}>
              <Text style={[styles.sheetTitle, { color: theme.text }]}>
                {help.name ? `About ${help.name}` : 'About me'}
              </Text>
              <View style={styles.qrBox}>
                <QrCode value={aboutMeText(help)} size={qrSize} errorCorrectionLevel="L" />
              </View>
              <Text style={[styles.qrHint, { color: theme.muted }]}>
                Scan with any camera. It works offline and needs no account.
              </Text>
              {lines.map(([label, value]) => (
                <View key={label} style={styles.line}>
                  <Text style={[styles.lineLabel, { color: theme.muted }]}>{label}</Text>
                  <Text style={[styles.lineValue, { color: theme.text }]}>{value}</Text>
                </View>
              ))}
              {!lines.length ? <Notice>Add a few details so the card is useful.</Notice> : null}
            </ScrollView>
            <Button label="Close" variant="secondary" onPress={() => setShowCard(false)} />
          </View>
        </View>
      </Modal>
    </GroupedCard>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, padding: 16 },
  field: { gap: 6 },
  label: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3 },
  line: { gap: 2 },
  lineLabel: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  lineValue: { fontSize: 16, lineHeight: 21 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  sheetContent: { gap: 12, alignItems: 'center', paddingBottom: 8 },
  sheetTitle: { fontSize: 24, fontWeight: '700', letterSpacing: -0.4, alignSelf: 'flex-start' },
  qrBox: { padding: 10, borderRadius: 16, backgroundColor: '#FFFFFF' },
  qrHint: { fontSize: 14, textAlign: 'center' },
});
