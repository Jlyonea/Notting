import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ActionMenu } from '../../shared/ui/ActionMenu';
import type { ActionMenuItem } from '../../shared/ui/ActionMenu';
import { AppButton } from '../../shared/ui/AppButton';
import { IconButton } from '../../shared/ui/IconButton';
import { SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import { THEME_PREFERENCE_LABELS } from '../settings/appSettings';

interface EditorToolbarProps {
  fileName: string;
  hasChanges: boolean;
  canSave: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isSearching: boolean;
  versionCount: number;
  isBusy: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onToggleSearch: () => void;
  onOpenLibrary: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onShare: () => void;
  onExportPdf: () => void;
  onOpenVersions: () => void;
  onClose: () => void;
}

export function EditorToolbar({
  fileName,
  hasChanges,
  canSave,
  canUndo,
  canRedo,
  isSearching,
  versionCount,
  isBusy,
  onUndo,
  onRedo,
  onToggleSearch,
  onOpenLibrary,
  onSave,
  onSaveAs,
  onShare,
  onExportPdf,
  onOpenVersions,
  onClose,
}: EditorToolbarProps) {
  const { theme, preference, cyclePreference } = useTheme();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const themeLabel = THEME_PREFERENCE_LABELS[preference];

  const menuItems: ActionMenuItem[] = [
	{ key: 'saveAs', icon: '📁', label: 'Salvar como', description: 'Escolher uma pasta do celular', disabled: isBusy, onPress: onSaveAs },
	{ key: 'share', icon: '📤', label: 'Compartilhar', description: 'Enviar o .docx por outro app', disabled: isBusy, onPress: onShare },
	{ key: 'pdf', icon: '📄', label: 'Exportar PDF', description: 'Gerar um PDF das páginas', disabled: isBusy, onPress: onExportPdf },
	{
	  key: 'versions',
	  icon: '🕘',
	  label: 'Versões',
	  description: versionCount > 0 ? `${versionCount} versão(ões) anterior(es)` : 'Nenhuma versão anterior ainda',
	  disabled: isBusy,
	  onPress: onOpenVersions,
	},
	{ key: 'theme', icon: themeLabel.icon, label: themeLabel.label, description: 'Toque para trocar', onPress: cyclePreference },
	{ key: 'close', icon: '✖', label: 'Fechar documento', tone: 'danger', disabled: isBusy, onPress: onClose },
  ];

  return (
	<View style={[styles.bar, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
	  <View style={styles.row}>
		<Text style={[styles.fileName, { color: theme.colors.text }]} numberOfLines={1}>
		  {hasChanges && <Text style={{ color: theme.status.warning.border }}>● </Text>}
		  {fileName}
		</Text>
		<IconButton icon="↶" accessibilityLabel="Desfazer" disabled={isBusy || !canUndo} onPress={onUndo} />
		<IconButton icon="↷" accessibilityLabel="Refazer" disabled={isBusy || !canRedo} onPress={onRedo} />
		<IconButton icon="🔍" accessibilityLabel="Buscar no documento" active={isSearching} disabled={isBusy} onPress={onToggleSearch} />
		<IconButton icon="📚" accessibilityLabel="Documentos" disabled={isBusy} onPress={onOpenLibrary} />
	  </View>
	  <View style={styles.row}>
		<AppButton
		  label={canSave ? 'Salvar' : 'Salvo'}
		  icon={canSave ? '💾' : '✅'}
		  variant="success"
		  compact
		  disabled={isBusy || !canSave}
		  style={styles.flex}
		  onPress={onSave}
		/>
		<AppButton label="Mais" icon="⋯" variant="neutral" compact style={styles.flex} onPress={() => setIsMenuOpen(true)} />
	  </View>
	  <ActionMenu visible={isMenuOpen} title={fileName} items={menuItems} onClose={() => setIsMenuOpen(false)} />
	</View>
  );
}

const styles = StyleSheet.create({
  bar: {
	paddingHorizontal: SPACING.md,
	paddingVertical: SPACING.sm,
	gap: SPACING.sm,
	borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.sm,
  },
  fileName: {
	flex: 1,
	fontSize: 16,
	fontWeight: '700',
  },
  flex: {
	flex: 1,
  },
});
