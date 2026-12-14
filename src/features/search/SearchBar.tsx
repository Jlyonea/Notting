import { StyleSheet, Text, TextInput, View } from 'react-native';

import { IconButton } from '../../shared/ui/IconButton';
import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';

interface SearchBarProps {
  query: string;
  total: number;
  current: number;
  onChangeQuery: (query: string) => void;
  onStep: (delta: number) => void;
  onClose: () => void;
}

export function SearchBar({ query, total, current, onChangeQuery, onStep, onClose }: SearchBarProps) {
  const { theme } = useTheme();
  const hasQuery = query.trim().length > 0;
  const noResults = hasQuery && total === 0;
  const counter = !hasQuery ? '' : noResults ? 'Nenhum resultado' : `${current}/${total}`;

  return (
	<View style={[styles.container, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
	  <TextInput
		value={query}
		onChangeText={onChangeQuery}
		placeholder="Buscar no documento"
		placeholderTextColor={theme.colors.placeholder}
		autoFocus
		returnKeyType="search"
		onSubmitEditing={() => onStep(1)}
		style={[
		  styles.input,
		  { color: theme.colors.text, backgroundColor: theme.colors.inputBackground, borderColor: theme.colors.border },
		]}
	  />
	  {counter ? (
		<Text
		  style={[styles.counter, { color: noResults ? theme.status.warning.text : theme.colors.textSecondary }]}
		  numberOfLines={1}
		>
		  {noResults ? `⚠️ ${counter}` : counter}
		</Text>
	  ) : null}
	  <IconButton icon="‹" accessibilityLabel="Resultado anterior" disabled={total === 0} onPress={() => onStep(-1)} />
	  <IconButton icon="›" accessibilityLabel="Próximo resultado" disabled={total === 0} onPress={() => onStep(1)} />
	  <IconButton icon="✖" accessibilityLabel="Fechar busca" onPress={onClose} />
	</View>
  );
}

const styles = StyleSheet.create({
  container: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.xs + 2,
	paddingHorizontal: SPACING.sm,
	paddingVertical: SPACING.sm,
	borderBottomWidth: 1,
  },
  input: {
	flex: 1,
	minHeight: 40,
	paddingHorizontal: SPACING.md,
	borderWidth: 1,
	borderRadius: RADIUS.md,
	fontSize: 15,
  },
  counter: {
	maxWidth: 130,
	fontSize: 12,
	fontWeight: '700',
  },
});
