import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

const lightLogo = require('../../assets/neomemory-logo.png');
const darkLogo = require('../../assets/neomemory-logo-dark.png');

export function LaunchLogoCanvas({ dark }: { dark: boolean }) {
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(Math.max(width * 0.72, 220), 340);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: dark ? '#000000' : '#FFFFFF' },
      ]}
    >
      <StatusBar
        barStyle={dark ? 'light-content' : 'dark-content'}
        backgroundColor={dark ? '#000000' : '#FFFFFF'}
      />
      <Image
        source={dark ? darkLogo : lightLogo}
        style={[styles.logo, { width: logoWidth }]}
        resizeMode="contain"
        accessibilityLabel="NeoMemory"
      />
    </View>
  );
}

export function LaunchSplash({
  dark,
  ready,
  onFinish,
}: {
  dark: boolean;
  ready: boolean;
  onFinish: () => void;
}) {
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(Math.max(width * 0.72, 220), 340);
  const opacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.96)).current;
  const minElapsedRef = useRef(false);
  const readyRef = useRef(ready);
  const dismissedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  readyRef.current = ready;
  onFinishRef.current = onFinish;

  const tryDismiss = useRef(() => {
    if (dismissedRef.current || !minElapsedRef.current || !readyRef.current) {
      return;
    }
    dismissedRef.current = true;
    Animated.timing(opacity, {
      toValue: 0,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onFinishRef.current();
    });
  }).current;

  useEffect(() => {
    Animated.spring(logoScale, {
      toValue: 1,
      speed: 22,
      bounciness: 5,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      minElapsedRef.current = true;
      tryDismiss();
    }, 1150);

    return () => clearTimeout(timer);
  }, [logoScale, tryDismiss]);

  useEffect(() => {
    if (ready) {
      tryDismiss();
    }
  }, [ready, tryDismiss]);

  return (
    <Animated.View
      pointerEvents="auto"
      accessibilityViewIsModal
      accessibilityLabel="Launching NeoMemory"
      style={[
        StyleSheet.absoluteFill,
        styles.container,
        styles.overlay,
        {
          backgroundColor: dark ? '#000000' : '#FFFFFF',
          opacity,
        },
      ]}
    >
      <Animated.View style={{ transform: [{ scale: logoScale }] }}>
        <Image
          source={dark ? darkLogo : lightLogo}
          style={[styles.logo, { width: logoWidth }]}
          resizeMode="contain"
          accessibilityLabel="NeoMemory"
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  overlay: {
    zIndex: 100,
    elevation: 20,
  },
  logo: {
    aspectRatio: 3,
    height: undefined,
  },
});
