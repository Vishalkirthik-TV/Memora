import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Body, Button, Title } from '../ui/controls';

export function CaptureScreen({ recording, active, status, busy, photo, onPhoto, onStart, onStop }: {
  recording: boolean;
  active: boolean;
  status: string;
  busy: boolean;
  photo?: string;
  onPhoto: (uri: string) => void;
  onStart: () => void;
  onStop: () => void;
}) {
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [takingPhoto, setTakingPhoto] = useState(false);
  const [cameraError, setCameraError] = useState('');

  async function openCamera() {
    setCameraError('');
    try {
      if (!permission?.granted && !(await requestPermission()).granted) {
        setCameraError('Allow camera access to add a photo to this memory.');
        return;
      }
      setCameraOpen(true);
    } catch {
      setCameraError('The camera could not be opened. Check camera permissions and try again.');
    }
  }

  useEffect(() => {
    if (recording) void openCamera();
    else setCameraOpen(false);
  }, [recording]);

  async function capturePhoto() {
    if (!camera.current || takingPhoto) return;
    setTakingPhoto(true);
    setCameraError('');
    try {
      const picture = await camera.current.takePictureAsync({ quality: 0.7 });
      if (!picture?.uri) throw new Error('The camera returned no photo.');
      onPhoto(picture.uri);
      setCameraOpen(false);
    } catch {
      setCameraError('The photo could not be captured. Try again.');
    } finally {
      setTakingPhoto(false);
    }
  }

  return (
    <View style={styles.container}>
      <Title>Capture the moment</Title>
      <Body>{recording
        ? status + ' · Press Volume Down or tap below to stop and save.'
        : active
          ? status.startsWith('Requesting microphone')
            ? status
            : 'Transcribing your recording on this phone…'
          : 'Your voice recording, transcript, and photo will be saved as a memory.'}</Body>
      {cameraOpen
        ? <CameraView ref={camera} style={styles.camera} facing="back" />
        : photo && <Image source={{ uri: photo }} accessibilityLabel="Photo for this memory" style={styles.photo} />}
      {!!cameraError && <Body>{cameraError}</Body>}
      {cameraOpen ? (
        <>
          <Button label={takingPhoto ? 'Taking photo…' : 'Capture photo'} icon="camera-outline"
            disabled={takingPhoto} onPress={() => void capturePhoto()} />
          <Button label="Cancel camera" variant="secondary" disabled={takingPhoto}
            onPress={() => setCameraOpen(false)} />
        </>
      ) : (
        <Button label={photo ? 'Retake photo' : 'Take photo'} icon="camera-outline"
          disabled={busy || !recording} onPress={() => void openCamera()} />
      )}
      {recording
        ? <Button label="Stop and save memory" icon="stop-circle-outline" onPress={onStop} />
        : !active && <Button label="Start recording" icon="mic-outline" disabled={busy} onPress={onStart} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  camera: { height: 300, width: '100%', borderRadius: 20, overflow: 'hidden' },
  photo: { height: 300, width: '100%', borderRadius: 20, resizeMode: 'cover' },
});
