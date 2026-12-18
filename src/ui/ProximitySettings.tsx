import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Entry } from '../../memory';
import { GroupedCard, SegmentedControl, TactileSlider } from '../components/ui';
import {
  MAX_MAGNETIC_THRESHOLD_UT,
  MIN_MAGNETIC_THRESHOLD_UT,
  type ProximityController,
} from '../features/proximity';
import { Body, Button, Icon, Notice, Section } from './controls';
import { useTheme } from './theme';

export function ProximitySettingsCard({
  proximity,
  entries,
}: {
  proximity: ProximityController;
  entries: Entry[];
}) {
  const theme = useTheme();
  const { config, bluetooth, reading, designatedDevice, linkedEntry } = proximity;
  const selectedDeviceId = config.deviceId;
  const selectedEntryId = selectedDeviceId ? config.deviceLinks[selectedDeviceId] : undefined;
  const [devicesOpen, setDevicesOpen] = useState(!selectedDeviceId);
  const [memoryOpen, setMemoryOpen] = useState(Boolean(selectedDeviceId && !selectedEntryId));

  return (
    <GroupedCard
      header="Bluetooth & Magnetometer tap"
      footer="Pair your laptop via Bluetooth, then link a memory below. Bring your phone close to the laptop to automatically display it."
      contentStyle={styles.container}
    >
      <SegmentedControl<'off' | 'on'>
        accessibilityLabel="Bluetooth and Magnetometer tap recall"
        options={[
          { value: 'off', label: 'Off' },
          { value: 'on', label: 'On' },
        ]}
        value={config.enabled ? 'on' : 'off'}
        onChange={value => proximity.setEnabled(value === 'on')}
      />

      {!reading.available ? (
        <Notice>Magnetometer sensor is not available on this device.</Notice>
      ) : null}

      {bluetooth.error ? <Notice>{bluetooth.error}</Notice> : null}

      <Accordion
        title="1. Designated Bluetooth device"
        summary={
          designatedDevice
            ? `${designatedDevice.name}${designatedDevice.connected ? ' · Connected' : ' · Paired'}`
            : 'No device selected'
        }
        expanded={devicesOpen}
        onToggle={() => setDevicesOpen(open => !open)}
      >
        {!bluetooth.permissionGranted ? (
          <Button
            label="Allow Bluetooth access"
            icon="bluetooth-outline"
            onPress={() => void proximity.requestBluetoothPermission()}
          />
        ) : (
          <>
            <Button
              label="Refresh paired devices"
              icon="refresh-outline"
              variant="secondary"
              onPress={() => void proximity.refreshBluetooth()}
            />
            {bluetooth.devices.length === 0 ? (
              <Body>
                No paired Bluetooth devices found. Pair your laptop in Android Bluetooth settings,
                then tap Refresh.
              </Body>
            ) : (
              <View style={styles.list}>
                {bluetooth.devices.map(device => {
                  const selected = device.id === selectedDeviceId;
                  return (
                    <Pressable
                      key={device.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => proximity.selectDevice(device)}
                      style={[
                        styles.row,
                        {
                          backgroundColor: selected ? theme.peach : theme.background,
                          borderColor: selected ? theme.accent : theme.border,
                        },
                      ]}
                    >
                      <View style={styles.rowText}>
                        <Text
                          style={[styles.rowTitle, { color: theme.text }]}
                          numberOfLines={1}
                        >
                          {device.name}
                        </Text>
                        <Text style={[styles.rowSub, { color: theme.muted }]} numberOfLines={1}>
                          {device.connected ? 'Connected' : 'Paired (not connected)'} · {device.id}
                        </Text>
                      </View>
                      <Icon
                        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={selected ? theme.accent : theme.muted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            )}
          </>
        )}
      </Accordion>

      {selectedDeviceId ? (
        <Accordion
          title={`2. Memory for ${designatedDevice?.name ?? config.deviceName ?? 'selected device'}`}
          summary={linkedEntry ? linkedEntry.title : 'No memory selected'}
          expanded={memoryOpen}
          onToggle={() => setMemoryOpen(open => !open)}
        >
          {entries.length === 0 ? (
            <Body>Save a memory, person, or item first, then select it here.</Body>
          ) : (
            <View style={styles.list}>
              {entries.slice(0, 12).map(entry => {
                const selected = entry.id === selectedEntryId;
                return (
                  <Pressable
                    key={entry.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() =>
                      proximity.associateEntryWithDevice(
                        selectedDeviceId,
                        selected ? undefined : entry.id,
                      )
                    }
                    style={[
                      styles.row,
                      {
                        backgroundColor: selected ? theme.peach : theme.background,
                        borderColor: selected ? theme.accent : theme.border,
                      },
                    ]}
                  >
                    <View style={styles.rowText}>
                      <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                        {entry.title}
                      </Text>
                      <Text style={[styles.rowSub, { color: theme.muted }]} numberOfLines={1}>
                        {entry.kind}
                      </Text>
                    </View>
                    <Icon
                      name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={22}
                      color={selected ? theme.accent : theme.muted}
                    />
                  </Pressable>
                );
              })}
            </View>
          )}
        </Accordion>
      ) : null}

      <View style={styles.block}>
        <Section>3. Magnetic detection threshold</Section>
        <TactileSlider
          label="Trigger sensitivity"
          accessibilityLabel="Magnetic detection threshold in microtesla"
          minimumValue={MIN_MAGNETIC_THRESHOLD_UT}
          maximumValue={MAX_MAGNETIC_THRESHOLD_UT}
          step={5}
          value={config.thresholdUt}
          onValueChange={proximity.setThresholdUt}
          formatValue={val => `${Math.round(val)} µT`}
        />
        <Body>
          Lower values trigger from slightly farther away; higher values require bringing the phone
          closer to your laptop.
        </Body>
        {reading.available ? (
          <View
            style={[
              styles.meterBox,
              {
                backgroundColor: theme.background,
                borderColor:
                  reading.deltaUt >= config.thresholdUt ? theme.accent : theme.border,
              },
            ]}
          >
            <Text style={[styles.meterValue, { color: theme.text }]}>
              {reading.calibrated
                ? `Field ${Math.round(reading.fieldUt)} µT · Change ${Math.round(reading.deltaUt)} µT`
                : 'Calibrating magnetic baseline…'}
            </Text>
            <Text style={[styles.meterSub, { color: theme.muted }]}>
              {!config.enabled
                ? 'Turn On above to enable automatic popup'
                : !selectedDeviceId
                  ? 'Select your paired laptop above'
                  : !designatedDevice
                    ? `Waiting for ${config.deviceName ?? 'device'} to be paired via Bluetooth`
                    : !linkedEntry
                      ? 'Choose a memory to associate with this device'
                      : reading.armed
                        ? `Armed for ${designatedDevice.name} → "${linkedEntry.title}"`
                        : 'Move phone away from laptop to re-arm'}
            </Text>
          </View>
        ) : null}
        {reading.available ? (
          <Button
            label="Recalibrate baseline"
            icon="compass-outline"
            variant="secondary"
            onPress={proximity.recalibrate}
          />
        ) : null}
      </View>
    </GroupedCard>
  );
}

function Accordion({
  title,
  summary,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  summary?: string;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.block}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={[
          styles.accordionHeader,
          { backgroundColor: theme.background, borderColor: theme.border },
        ]}
      >
        <View style={styles.rowText}>
          <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
            {title}
          </Text>
          {summary ? (
            <Text style={[styles.rowSub, { color: theme.muted }]} numberOfLines={1}>
              {summary}
            </Text>
          ) : null}
        </View>
        <Icon
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={theme.muted}
        />
      </Pressable>
      {expanded ? <View style={styles.accordionBody}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16, padding: 16 },
  block: { gap: 10 },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  accordionBody: { gap: 10 },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  rowSub: { fontSize: 13 },
  meterBox: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  meterValue: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
  meterSub: { fontSize: 13 },
});
