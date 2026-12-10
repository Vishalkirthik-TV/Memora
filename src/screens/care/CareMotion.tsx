import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../ui/controls';
import { useTheme } from '../../ui/theme';

export type CareTone = 'sage' | 'blue' | 'sand' | 'lilac';
const toneInk = { sage: 'sageText', blue: 'blueText', sand: 'sandText', lilac: 'lilacText' } as const;
const native = Platform.OS !== 'web';

export function useReduceMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    if (!native && typeof window !== 'undefined') {
      const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setReduced(preference.matches);
      update();
      preference.addEventListener('change', update);
      return () => preference.removeEventListener('change', update);
    }
    let current = true;
    let changed = false;
    const event = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      changed = true;
      setReduced(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (current && !changed) setReduced(value);
    }).catch(() => {});
    return () => { current = false; event?.remove(); };
  }, []);
  return reduced;
}

export function Reveal({ children }: { children: ReactNode }) {
  const reduced = useReduceMotion();
  const [value] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) return;
    value.setValue(0);
    const entrance = Animated.timing(value, {
      toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: native,
    });
    entrance.start();
    return () => entrance.stop();
  }, [reduced, value]);
  return (
    <Animated.View style={[styles.reveal, !reduced && {
      transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
      opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }),
    }]}>{children}</Animated.View>
  );
}

export function ActivityArt({ icon, tone, small, active = false, bleed = false }: {
  icon: IconName; tone: CareTone; small?: boolean; active?: boolean; bleed?: boolean;
}) {
  const theme = useTheme();
  const reduced = useReduceMotion();
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    pulse.setValue(0);
    if (reduced || !active) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 3600, easing: Easing.inOut(Easing.sin),
        useNativeDriver: native, isInteraction: false }),
      Animated.timing(pulse, { toValue: 0, duration: 3600, easing: Easing.inOut(Easing.sin),
        useNativeDriver: native, isInteraction: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [active, reduced, pulse]);

  const ink = theme[toneInk[tone]];
  return (
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[
        styles.canvas,
        small && styles.small,
        bleed && styles.bleed,
        { backgroundColor: theme[tone] },
      ]}>
      <View style={[styles.ring, small && styles.smallRing, { borderColor: ink }]} />
      <View style={[styles.dot, { backgroundColor: ink }]} />
      <View style={[styles.spark, { borderColor: ink }]} />
      <Animated.View style={[styles.orb, small && styles.smallOrb, {
        backgroundColor: theme.surface,
        borderColor: theme.cardBorder,
      },
        active && !reduced && {
          transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }],
        }]}>
        <Icon name={icon} size={small ? 26 : 52} color={ink} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  reveal: { gap: 15 },
  canvas: { minHeight: 176, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  small: { minHeight: 90, borderRadius: 14 },
  bleed: { minHeight: 0, width: '100%', flex: 1, borderRadius: 0 },
  ring: { position: 'absolute', width: 218, height: 218, borderRadius: 109, borderWidth: 1, opacity: 0.18,
    top: -53, right: -48 },
  smallRing: { width: 126, height: 126, borderRadius: 63, top: -36, right: -23 },
  dot: { position: 'absolute', top: '25%', left: '20%', width: 7, height: 7, borderRadius: 3.5, opacity: 0.36 },
  spark: { position: 'absolute', bottom: '23%', right: '19%', width: 10, height: 10, borderWidth: 1,
    borderRadius: 5, opacity: 0.4 },
  orb: { width: 96, height: 96, borderRadius: 28, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center' },
  smallOrb: { width: 50, height: 50, borderRadius: 15 },
});
