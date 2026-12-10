import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Body, Button, Notice } from '../../ui/controls';
import { useTheme } from '../../ui/theme';
import { Reveal } from './CareMotion';
import { PuzzleStage } from './PuzzleStage';

type Shape = 'Square' | 'Corner left' | 'Corner right';
type Piece = { cell: number; shape: Shape; color: string };
const colorNames: Record<string, string> = {
  '#4F80AC': 'Blue', '#8267AF': 'Purple', '#AB603A': 'Rust',
  '#3F795E': 'Green', '#A86B47': 'Amber', '#6686AE': 'Slate blue',
};
const levels: { title: string; pieces: Piece[] }[] = [
  { title: 'A little sailboat', pieces: [
    { cell: 1, shape: 'Corner left', color: '#4F80AC' },
    { cell: 4, shape: 'Corner right', color: '#8267AF' },
    { cell: 6, shape: 'Corner right', color: '#AB603A' },
    { cell: 7, shape: 'Square', color: '#AB603A' },
    { cell: 8, shape: 'Corner left', color: '#AB603A' },
  ] },
  { title: 'A hillside cabin', pieces: [
    { cell: 0, shape: 'Corner left', color: '#3F795E' },
    { cell: 1, shape: 'Corner right', color: '#3F795E' },
    { cell: 3, shape: 'Square', color: '#A86B47' },
    { cell: 4, shape: 'Square', color: '#A86B47' },
    { cell: 6, shape: 'Square', color: '#6686AE' },
    { cell: 7, shape: 'Square', color: '#A86B47' },
  ] },
];

function Tile({ shape, size, color }: { shape: Shape; size: number; color: string }) {
  if (shape === 'Square') return <View style={{ width: size, height: size, backgroundColor: color }} />;
  return <View style={{
    width: 0, height: 0, borderStyle: 'solid', borderBottomWidth: size, borderBottomColor: color,
    borderLeftWidth: shape === 'Corner right' ? size : 0, borderLeftColor: 'transparent',
    borderRightWidth: shape === 'Corner left' ? size : 0, borderRightColor: 'transparent',
  }} />;
}

export function MosaicWorkshop({ busy, onComplete }: { busy: boolean; onComplete: () => void }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const size = Math.floor(Math.min(width - 70, 225) / 3);
  const [level, setLevel] = useState(0);
  const [selected, setSelected] = useState<number>();
  const [placed, setPlaced] = useState<Record<number, number>>({});
  const [hint, setHint] = useState('');
  const { title, pieces } = levels[level];
  const complete = Object.keys(placed).length === pieces.length;
  const remaining = pieces.filter(piece => !Object.values(placed).includes(piece.cell));
  function reset() {
    setPlaced({});
    setSelected(undefined);
    setHint('');
  }

  return <PuzzleStage level={level} total={levels.length} title={title}
    instruction="Choose a tile, then tap its matching space on the board.">
    <View style={[styles.boardPanel, { backgroundColor: theme.blue }]}>
      <View style={[styles.board, { width: 3 * size }]}>
        {Array.from({ length: 9 }, (_, cell) => {
          const target = pieces.find(piece => piece.cell === cell);
          const placedTile = pieces.find(piece => piece.cell === placed[cell]);
          return target ? (
            <Pressable key={cell} accessibilityRole="button"
              accessibilityLabel={colorNames[target.color] + ' ' + target.shape.toLowerCase() + ' space, tile ' + (cell + 1)}
              disabled={Boolean(placedTile) || busy} style={[styles.slot, { width: size, height: size, borderColor: theme.blueText }]}
              onPress={() => {
                const tile = pieces.find(piece => piece.cell === selected);
                if (!tile) { setHint('Choose a tile from the tray first.'); return; }
                if (tile.shape !== target.shape || tile.color !== target.color) {
                  setHint('Try a different space for this tile.'); return;
                }
                setPlaced(previous => ({ ...previous, [cell]: tile.cell }));
                setSelected(undefined);
                setHint('');
              }}>
              <Tile shape={target.shape} size={size - 2} color={placedTile ? placedTile.color : theme.line} />
              {!placedTile && <View pointerEvents="none" style={[styles.swatch, { backgroundColor: target.color }]} />}
            </Pressable>
          ) : <View key={cell} style={{ width: size, height: size }} />;
        })}
      </View>
      <Body>{Object.keys(placed).length} of {pieces.length} tiles placed</Body>
    </View>
    {!complete && <View style={styles.tray}>
      {remaining.map(piece => (
        <Pressable key={piece.cell} accessibilityRole="button"
          accessibilityLabel={colorNames[piece.color] + ' ' + piece.shape.toLowerCase() + ' piece ' + (piece.cell + 1)}
          accessibilityState={{ selected: selected === piece.cell }} onPress={() => { setSelected(piece.cell); setHint(''); }}
          style={[styles.choice, { backgroundColor: theme.surface, borderColor: selected === piece.cell ? theme.accent : theme.line }]}>
          <Tile shape={piece.shape} size={32} color={piece.color} />
          <Text style={[styles.text, { color: theme.text }]}>{piece.shape}</Text>
        </Pressable>
      ))}
    </View>}
    {hint && <Notice>{hint}</Notice>}
    {complete ? <Reveal><Button label={level + 1 === levels.length ? 'Finish activity' : 'Next mosaic'} disabled={busy}
      icon="checkmark" onPress={() => {
        if (level + 1 === levels.length) onComplete();
        else { reset(); setLevel(current => current + 1); }
      }} /></Reveal> :
      <Button label="Reset pieces" variant="secondary" icon="refresh-outline" onPress={reset} />}
  </PuzzleStage>;
}

const styles = StyleSheet.create({
  boardPanel: { borderRadius: 24, padding: 12, alignItems: 'center', gap: 8 },
  board: { flexDirection: 'row', flexWrap: 'wrap' },
  slot: { justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderStyle: 'dashed' },
  swatch: { position: 'absolute', right: 5, bottom: 5, width: 12, height: 12, borderRadius: 6 },
  tray: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minWidth: 85, flexGrow: 1, minHeight: 72, gap: 6, padding: 8, alignItems: 'center',
    justifyContent: 'center', borderWidth: 2, borderRadius: 15 },
  text: { fontWeight: '600', fontSize: 14 },
});
