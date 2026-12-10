import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Button } from './controls';

export function AudioClip({ uri, disabled }: { uri: string; disabled?: boolean }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  return <Button label={status.playing ? 'Pause voice note' : 'Play voice note'}
    icon={status.playing ? 'pause-outline' : 'play-outline'} variant="secondary"
    disabled={disabled || !status.isLoaded} onPress={async () => {
      if (status.playing) player.pause();
      else {
        if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.05)) {
          await player.seekTo(0);
        }
        player.play();
      }
    }} />;
}
