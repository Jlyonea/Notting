import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ActionMenuItem } from '../../shared/ui/ActionMenu';
import { DropdownMenu } from '../../shared/ui/DropdownMenu';
import { IconButton } from '../../shared/ui/IconButton';
import { MemoryCardIcon } from '../../shared/ui/MemoryCardIcon';
import { Popover } from '../../shared/ui/Popover';
import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import { THEME_TOGGLE_LABELS } from '../settings/appSettings';

type OpenPopover = 'menu' | 'name' | null;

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
  const { theme, toggleScheme } = useTheme();
  const { colors } = theme;
  const barRef = useRef<View>(null);
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const [popoverTop, setPopoverTop] = useState(0);
  const themeLabel = THEME_TOGGLE_LABELS[theme.scheme];

  // Opens the menu or the name bubble right under the header.
  const open = (popover: Exclude<OpenPopover, null>) => {
	const bar = barRef.current;
	if (!bar) {
	  setOpenPopover(popover);
	  return;
	}
	bar.measureInWindow((_x, y, _width, height) => {
	  setPopoverTop(y + height + SPACING.xs);
	  setOpenPopover(popover);
	});
  };

  const close = () => setOpenPopover(null);

  const menuItems: ActionMenuItem[] = [
	{
	  key: 'search',
	  icon: '🔍',
	  label: isSearching ? 'Fechar busca' : 'Buscar no documento',
	  disabled: isBusy,
	  onPress: onToggleSearch,
	},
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
	{ key: 'theme', icon: themeLabel.icon, label: themeLabel.label, description: 'A escolha fica salva', onPress: toggleScheme },
	{ key: 'close', icon: '✖', label: 'Fechar documento', tone: 'danger', disabled: isBusy, onPress: onClose },
  ];

  const isSaveEnabled = !isBusy && canSave;
  const saveBackground = canSave ? colors.success : colors.surfaceAlt;

  return (
	<View
	  ref={barRef}
	  collapsable={false}
	  style={[styles.bar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
	>
	  <Pressable
		accessibilityRole="button"
		accessibilityLabel={`Documento ${fileName}. Toque para ver o nome completo.`}
		onPress={() => open('name')}
		style={styles.nameArea}
	  >
		<Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1} ellipsizeMode="tail">
		  {hasChanges && <Text style={{ color: theme.status.warning.border }}>● </Text>}
		  {fileName}
		</Text>
	  </Pressable>
	  <Pressable
		accessibilityRole="button"
		accessibilityLabel={canSave ? 'Salvar' : 'Documento salvo'}
		accessibilityState={{ disabled: !isSaveEnabled }}
		disabled={!isSaveEnabled}
		onPress={onSave}
		hitSlop={4}
		style={({ pressed }) => [
		  styles.saveButton,
		  { backgroundColor: saveBackground, borderColor: canSave ? colors.success : colors.border },
		  pressed && styles.pressed,
		  isBusy && styles.disabled,
		]}
	  >
		<MemoryCardIcon color={canSave ? colors.onSolid : colors.textMuted} backgroundColor={saveBackground} />
		{!canSave && (
		  <View style={[styles.savedBadge, { backgroundColor: colors.success, borderColor: colors.surface }]}>
			<Text style={[styles.savedBadgeText, { color: colors.onSolid }]}>✓</Text>
		  </View>
		)}
	  </Pressable>
	  <IconButton icon="↶" accessibilityLabel="Desfazer" compact disabled={isBusy || !canUndo} onPress={onUndo} />
	  <IconButton icon="↷" accessibilityLabel="Refazer" compact disabled={isBusy || !canRedo} onPress={onRedo} />
	  <IconButton icon="📚" accessibilityLabel="Documentos" compact disabled={isBusy} onPress={onOpenLibrary} />
	  <IconButton
		icon="☰"
		accessibilityLabel="Menu: buscar, salvar como, compartilhar, PDF, versões, tema e fechar"
		compact
		active={openPopover === 'menu' || isSearching}
		onPress={() => open('menu')}
	  />
	  <DropdownMenu visible={openPopover === 'menu'} top={popoverTop} items={menuItems} onClose={close} />
	  <Popover visible={openPopover === 'name'} top={popoverTop} side="left" onClose={close} style={styles.nameBubble}>
		<Text style={[styles.nameBubbleText, { color: colors.text }]}>{fileName}</Text>
		{hasChanges && (
		  <Text style={[styles.nameBubbleStatus, { color: theme.status.warning.text }]}>● Alterações não salvas</Text>
		)}
	  </Popover>
	</View>
  );
}

const styles = StyleSheet.create({
  bar: {
	flexDirection: 'row',
	alignItems: 'center',
	gap: SPACING.xs + 2,
	paddingHorizontal: SPACING.md,
	paddingVertical: SPACING.sm,
	borderBottomWidth: StyleSheet.hairlineWidth,
  },
  nameArea: {
	flex: 1,
	minWidth: 0,
	minHeight: 36,
	justifyContent: 'center',
  },
  fileName: {
	fontSize: 16,
	fontWeight: '700',
  },
  saveButton: {
	width: 36,
	height: 36,
	borderRadius: RADIUS.md,
	borderWidth: 1,
	alignItems: 'center',
	justifyContent: 'center',
  },
  savedBadge: {
	position: 'absolute',
	right: -4,
	bottom: -4,
	width: 16,
	height: 16,
	borderRadius: RADIUS.pill,
	borderWidth: 2,
	alignItems: 'center',
	justifyContent: 'center',
  },
  savedBadgeText: {
	fontSize: 8,
	fontWeight: '900',
  },
  pressed: {
	opacity: 0.7,
	transform: [{ scale: 0.95 }],
  },
  disabled: {
	opacity: 0.35,
  },
  nameBubble: {
	paddingHorizontal: SPACING.md,
	paddingVertical: SPACING.sm + 2,
	gap: SPACING.xs,
  },
  nameBubbleText: {
	fontSize: 15,
	fontWeight: '700',
  },
  nameBubbleStatus: {
	fontSize: 12,
	fontWeight: '600',
  },
});
