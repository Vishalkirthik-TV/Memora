import { useEffect, useRef, useState } from 'react';
import {
  Animated, Linking, Platform, StyleSheet, Text, useWindowDimensions, Vibration, View,
} from 'react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import type { EmergencyContact } from '../features/care';
import type { SafePlace } from '../features/safePlace';
import { GroupedCard, TactileTopBevel, getTactileShadow } from '../components/ui';
import { Body, Button, Icon, IconButton, Notice, Section, Title } from '../ui/controls';
import { useTheme } from '../ui/theme';

const nearMeters = 40;
const arriveMeters = 15;
const escalationMs = 3 * 60 * 1000;
const green = '#34C759';
const greenInk = '#2F9E44';

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function toDegrees(value: number) {
  return (value * 180) / Math.PI;
}

function distanceBetween(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
) {
  const earthRadius = 6371000;
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

function bearingBetween(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
) {
  const y = Math.sin(toRadians(to.longitude - from.longitude)) * Math.cos(toRadians(to.latitude));
  const x = Math.cos(toRadians(from.latitude)) * Math.sin(toRadians(to.latitude)) -
    Math.sin(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) *
    Math.cos(toRadians(to.longitude - from.longitude));
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

function distanceLabel(meters: number) {
  if (meters < 1000) return `${Math.max(0, Math.round(meters))} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function turnHint(relative: number) {
  const angle = ((relative + 540) % 360) - 180;
  const magnitude = Math.abs(angle);
  if (magnitude < 20) return 'Straight ahead';
  if (magnitude > 160) return 'Turn around';
  return angle > 0 ? 'Turn right' : 'Turn left';
}

function turnIcon(relative: number) {
  const angle = ((relative + 540) % 360) - 180;
  const magnitude = Math.abs(angle);
  if (magnitude < 20) return 'arrow-up-outline';
  if (magnitude > 160) return 'arrow-down-outline';
  return angle > 0 ? 'arrow-forward-outline' : 'arrow-back-outline';
}

function dialNumber(phone: string) {
  const clean = phone.trim().replace(/[\s().-]/g, '');
  return /^\+?\d{3,15}$/.test(clean) ? clean : '';
}

const ticks = Array.from({ length: 24 }, (_, index) => index * 15);
const cardinals = [
  { label: 'N', angle: 0 },
  { label: 'E', angle: 90 },
  { label: 'S', angle: 180 },
  { label: 'W', angle: 270 },
];

export function CompassScreen({
  safePlace,
  contacts,
  onOpenSettings,
}: {
  safePlace?: SafePlace;
  contacts: EmergencyContact[];
  onOpenSettings: () => void;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const size = Math.min(width - 40, 320);
  const [position, setPosition] = useState<{ latitude: number; longitude: number }>();
  const [heading, setHeading] = useState(0);
  const [permission, setPermission] = useState<'checking' | 'granted' | 'denied'>('checking');
  const [attempt, setAttempt] = useState(0);
  const [escalated, setEscalated] = useState(false);
  const pulse = useRef(new Animated.Value(0)).current;

  const distance = position && safePlace ? distanceBetween(position, safePlace) : undefined;
  const bearing = position && safePlace ? bearingBetween(position, safePlace) : 0;
  const relative = ((bearing - heading + 540) % 360) - 180;
  const near = distance !== undefined && distance <= nearMeters;
  const arrived = distance !== undefined && distance <= arriveMeters;

  const distanceRef = useRef<number | undefined>(undefined);
  distanceRef.current = distance;
  const contactsRef = useRef(contacts);
  contactsRef.current = contacts;
  const nearRef = useRef(false);
  const bestRef = useRef(Infinity);
  const progressAtRef = useRef(Date.now());
  const escalatedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let positionSub: Location.LocationSubscription | undefined;
    let headingSub: Location.LocationSubscription | undefined;
    setPermission('checking');
    (async () => {
      const result = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (result.status !== 'granted') {
        setPermission('denied');
        return;
      }
      setPermission('granted');
      positionSub = await Location.watchPositionAsync({
        accuracy: Location.Accuracy.High,
        distanceInterval: 5,
        timeInterval: 4000,
      }, value => {
        if (!cancelled) {
          setPosition({ latitude: value.coords.latitude, longitude: value.coords.longitude });
        }
      });
      headingSub = await Location.watchHeadingAsync(value => {
        if (!cancelled) setHeading(value.trueHeading >= 0 ? value.trueHeading : value.magHeading);
      });
    })().catch(() => {
      if (!cancelled) setPermission('denied');
    });
    return () => {
      cancelled = true;
      positionSub?.remove();
      headingSub?.remove();
    };
  }, [attempt]);

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 1400, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => {
    if (near && !nearRef.current) {
      nearRef.current = true;
      Vibration.vibrate([0, 60, 50, 60]);
      const repeat = setInterval(() => Vibration.vibrate(40), 20000);
      return () => clearInterval(repeat);
    }
    if (!near) nearRef.current = false;
  }, [near]);

  useEffect(() => {
    if (!arrived) return;
    Vibration.vibrate(200);
    escalatedRef.current = false;
    setEscalated(false);
  }, [arrived]);

  useEffect(() => {
    const timer = setInterval(() => {
      const current = distanceRef.current;
      if (current === undefined) return;
      if (current <= nearMeters) {
        bestRef.current = current;
        progressAtRef.current = Date.now();
        return;
      }
      if (current < bestRef.current - 10) {
        bestRef.current = current;
        progressAtRef.current = Date.now();
        if (escalatedRef.current) {
          escalatedRef.current = false;
          setEscalated(false);
        }
        return;
      }
      if (!escalatedRef.current && Date.now() - progressAtRef.current > escalationMs) {
        escalatedRef.current = true;
        setEscalated(true);
        Vibration.vibrate([0, 120, 80, 120]);
        const contact = contactsRef.current[0];
        void Notifications.getPermissionsAsync()
          .then(permission => {
            if (!permission.granted) return;
            return Notifications.scheduleNotificationAsync({
              content: {
                title: 'Still trying to get home?',
                body: contact
                  ? `Call ${contact.name || 'your trusted contact'} - they can help.`
                  : 'Open NeoMemory to call a trusted contact.',
                data: { screen: 'compass' },
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: new Date(Date.now() + 1000),
                channelId: 'memora',
              },
            });
          })
          .catch(() => {});
      }
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  if (!safePlace) {
    return (
      <>
        <Title>Guide me home</Title>
        <GroupedCard contentStyle={styles.block}>
          <Icon name="home-outline" size={28} color={theme.accent} />
          <Body>Set your safe place in Settings first, then I can point you home.</Body>
          <Button label="Open Settings" icon="settings-outline" onPress={onOpenSettings} />
        </GroupedCard>
      </>
    );
  }

  const glowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.85] });
  const glowScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.03] });
  const dialRadius = size / 2;
  const contact = contacts[0];
  const contactPhone = contact ? dialNumber(contact.phone) : '';

  return (
    <>
      <Title>Guide me home</Title>

      {permission === 'denied' ? (
        <>
          <Notice>Location access is needed to guide you home.</Notice>
          <Button label="Allow location" icon="navigate-outline" onPress={() => setAttempt(value => value + 1)} />
        </>
      ) : null}

      <View
        accessibilityLabel={distance === undefined
          ? 'Compass to home'
          : `Compass to ${safePlace.name}. ${distanceLabel(distance)} away. ${turnHint(relative)}.`}
        style={styles.dialWrap}
      >
        <View
          style={[
            styles.dialShadow,
            {
              backgroundColor: theme.surface,
              ...getTactileShadow(theme.shadowColor, theme.dark ? 0.35 : 0.14, theme.dark ? 3 : 4),
            },
          ]}
        >
          <View style={[styles.dial, {
            width: size, height: size, borderRadius: dialRadius,
            backgroundColor: theme.surface, borderColor: theme.cardBorder,
          }]}>
            <TactileTopBevel color={theme.specular} borderRadius={dialRadius} />
            <View style={[styles.bezel, {
              borderRadius: dialRadius - 4,
              borderTopColor: theme.line,
              borderLeftColor: theme.line,
              borderRightColor: theme.dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.06)',
              borderBottomColor: theme.dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.06)',
            }]} />

            <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${-heading}deg` }] }]}>
              {ticks.map(angle => {
                const major = angle % 90 === 0;
                const medium = angle % 45 === 0;
                return (
                  <View
                    key={angle}
                    pointerEvents="none"
                    style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${angle}deg` }] }]}
                  >
                    <View style={[styles.tick, {
                      marginTop: 12,
                      height: major ? 14 : medium ? 10 : 6,
                      width: major ? 3 : 2,
                      backgroundColor: major ? theme.text : theme.muted,
                      opacity: major ? 0.9 : 0.5,
                    }]} />
                  </View>
                );
              })}
              {cardinals.map(item => (
                <View
                  key={item.label}
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${item.angle}deg` }] }]}
                >
                  <Text
                    style={[styles.cardinal, {
                      marginTop: 30,
                      color: item.label === 'N' ? theme.accent : theme.muted,
                    }]}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>

            <View pointerEvents="none" style={styles.glowLayer}>
              <Animated.View
                style={[styles.glow, {
                  width: size * 0.62,
                  height: size * 0.62,
                  borderRadius: size,
                  borderColor: near ? green : 'transparent',
                  backgroundColor: near ? 'rgba(52, 199, 89, 0.10)' : 'transparent',
                  opacity: near ? glowOpacity : 0,
                  transform: [{ scale: near ? glowScale : 1 }],
                }]}
              />
            </View>

            <View pointerEvents="none" style={styles.sheen} />

            <View pointerEvents="none" style={styles.needleLayer}>
              <View style={{ transform: [{ rotate: `${relative}deg` }], alignItems: 'center' }}>
                <View style={[styles.needle, { borderBottomColor: near ? green : theme.primaryOrange }]} />
                <View style={[styles.needleTail, { borderTopColor: theme.muted }]} />
              </View>
            </View>

            <View style={[styles.hub, {
              backgroundColor: theme.surface, borderColor: theme.cardBorder,
              ...getTactileShadow(theme.shadowColor, theme.dark ? 0.3 : 0.12, 2),
            }]}>
              <Text style={[styles.hubDistance, {
                color: near || arrived ? (theme.dark ? '#7BE495' : greenInk) : theme.text,
              }]}>
                {distance === undefined ? '…' : distanceLabel(distance)}
              </Text>
              <Text style={[styles.hubCaption, {
                color: near || arrived ? (theme.dark ? '#7BE495' : greenInk) : theme.muted,
              }]} numberOfLines={2}>
                {arrived ? `You are at ${safePlace.name}` : near ? 'Almost home' : `to ${safePlace.name}`}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <GroupedCard contentStyle={styles.block}>
        <View style={styles.hintRow}>
          <Icon
            name={turnIcon(relative)}
            size={26}
            color={near ? greenInk : theme.accent}
          />
          <View style={styles.copy}>
            <Text style={[styles.hint, { color: theme.text }]}>{turnHint(relative)}</Text>
            <Body>
              {distance === undefined
                ? 'Finding your position…'
                : `${distanceLabel(distance)} to ${safePlace.name}${safePlace.address ? ` · ${safePlace.address}` : ''}`}
            </Body>
          </View>
        </View>
        {arrived ? (
          <Notice>You have arrived. Take a moment, you made it.</Notice>
        ) : near ? (
          <Notice>You are close to home.</Notice>
        ) : null}
      </GroupedCard>

      {escalated ? (
        <GroupedCard header="Not getting closer?" contentStyle={styles.block}>
          <Body>
            You have been walking without getting nearer. Someone you trust can help.
          </Body>
          {contact ? (
            <View style={[styles.contact, { borderColor: theme.border }]}>
              <View style={styles.copy}>
                <Text style={[styles.contactName, { color: theme.text }]}>
                  {contact.name || 'Trusted contact'}
                </Text>
                <Text style={[styles.contactPhone, { color: theme.muted }]}>{contact.phone}</Text>
              </View>
              {contactPhone ? (
                <>
                  <IconButton
                    label={`Call ${contact.name || 'trusted contact'}`}
                    icon="call-outline"
                    onPress={() => { void Linking.openURL(`tel:${contactPhone}`).catch(() => {}); }}
                  />
                  <IconButton
                    label={`Message ${contact.name || 'trusted contact'}`}
                    icon="chatbubble-outline"
                    onPress={() => {
                      void Linking.openURL(
                        `sms:${contactPhone}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent('I am trying to get home and need help.')}`,
                      ).catch(() => {});
                    }}
                  />
                </>
              ) : null}
            </View>
          ) : (
            <Button label="Add a trusted contact" icon="person-add-outline"
              variant="secondary" onPress={onOpenSettings} />
          )}
          <Button
            label="I'm okay, keep guiding me"
            variant="secondary"
            onPress={() => {
              escalatedRef.current = false;
              setEscalated(false);
              bestRef.current = distanceRef.current ?? Infinity;
              progressAtRef.current = Date.now();
              Vibration.vibrate(30);
            }}
          />
        </GroupedCard>
      ) : null}

      <Section>How this works</Section>
      <Body>
        The arrow points to {safePlace.name}. Walk in that direction and the distance
        counts down. When you are close, the compass glows green and your phone
        gives a gentle buzz.
      </Body>
    </>
  );
}

const styles = StyleSheet.create({
  dialWrap: { alignItems: 'center', paddingVertical: 4 },
  dialShadow: { borderRadius: 999 },
  dial: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
  bezel: {
    position: 'absolute',
    top: 4, left: 4, right: 4, bottom: 4,
    borderWidth: 2,
  },
  tick: { alignSelf: 'center', borderRadius: 2 },
  cardinal: { alignSelf: 'center', fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  glowLayer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  glow: { borderWidth: 3 },
  needleLayer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  needle: {
    width: 0, height: 0,
    borderLeftWidth: 14, borderRightWidth: 14, borderBottomWidth: 54,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
  },
  needleTail: {
    width: 0, height: 0,
    borderLeftWidth: 9, borderRightWidth: 9, borderTopWidth: 26,
    borderLeftColor: 'transparent', borderRightColor: 'transparent',
    opacity: 0.45,
  },
  hub: {
    width: 118, height: 118, borderRadius: 59, borderWidth: 1, zIndex: 4,
    alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 8,
  },
  hubDistance: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  hubCaption: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  sheen: {
    position: 'absolute',
    top: 8, left: '14%', width: '58%', height: '26%',
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    transform: [{ rotate: '-16deg' }],
  },
  block: { gap: 12, padding: 16 },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, gap: 2 },
  hint: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  contact: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderRadius: 14, padding: 12,
  },
  contactName: { fontSize: 16, fontWeight: '700' },
  contactPhone: { fontSize: 13 },
});
