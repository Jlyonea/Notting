import { useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '../../shared/ui/AppButton';
import { useErrorDialog } from '../../shared/ui/errorDialogContext';
import type { StatusTone } from '../../shared/ui/theme';
import { RADIUS, SPACING } from '../../shared/ui/theme';
import { useTheme } from '../../shared/ui/themeContext';
import type { AppPermissions, PermissionState } from './appPermissions';
import { getAppPermissions, hasDeniedPermission, requestAppPermissions } from './appPermissions';

interface PermissionsScreenProps {
  onDone: () => void;
}

const STATE_LABELS: Record<PermissionState | 'always', { label: string; tone: StatusTone }> = {
  granted: { label: '✅ Permitido', tone: 'success' },
  denied: { label: '❌ Negado', tone: 'danger' },
  pending: { label: '⏳ Pendente', tone: 'warning' },
  always: { label: '✅ Sem permissão extra', tone: 'success' },
};

interface PermissionItem {
  key: string;
  icon: string;
  title: string;
  description: string;
  state: PermissionState | 'always';
}

/**
 * Welcome screen shown on the first launch. It explains and asks for every permission the app uses.
 */
export function PermissionsScreen({ onDone }: PermissionsScreenProps) {
  const { theme } = useTheme();
  const { colors, status } = theme;
  const { showError } = useErrorDialog();
  const [permissions, setPermissions] = useState<AppPermissions>({ camera: 'pending', photos: 'pending' });
  const [hasRequested, setHasRequested] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);

  // Reads the permissions again when the user comes back from the phone settings.
  useEffect(() => {
	const refresh = () =>
	  getAppPermissions()
		.then(setPermissions)
		.catch((error: unknown) => console.warn('Could not read the permissions.', error));
	refresh();
	const subscription = AppState.addEventListener('change', (state) => {
	  if (state === 'active') {
		refresh();
	  }
	});
	return () => subscription.remove();
  }, []);

  const handleRequest = async () => {
	setIsRequesting(true);
	try {
	  setPermissions(await requestAppPermissions());
	  setHasRequested(true);
	} catch (error) {
	  showError('Não foi possível pedir as permissões', error);
	} finally {
	  setIsRequesting(false);
	}
  };

  const handleOpenSettings = () => {
	Linking.openSettings().catch((error: unknown) => showError('Não foi possível abrir as configurações', error));
  };

  const items: PermissionItem[] = [
	{
	  key: 'documents',
	  icon: '📄',
	  title: 'Documentos do Word',
	  description: 'Você escolhe cada documento no seletor de arquivos do Android. Não precisa de permissão extra.',
	  state: 'always',
	},
	{
	  key: 'camera',
	  icon: '📷',
	  title: 'Câmera',
	  description: 'Para tirar fotos e inserir no documento.',
	  state: permissions.camera,
	},
	{
	  key: 'photos',
	  icon: '🖼️',
	  title: 'Fotos',
	  description: 'Para escolher imagens da galeria e inserir no documento.',
	  state: permissions.photos,
	},
  ];
  const isAllGranted = permissions.camera === 'granted' && permissions.photos === 'granted';
  const hasDenied = hasDeniedPermission(permissions);

  return (
	<ScrollView contentContainerStyle={styles.container}>
	  <View style={styles.header}>
		<Text style={[styles.title, { color: colors.text }]}>👋 Bem-vindo ao Notting</Text>
		<Text style={[styles.subtitle, { color: colors.textSecondary }]}>
		  Antes de começar, permita o acesso que o app usa. Você pode mudar isso depois nas configurações do celular.
		</Text>
	  </View>

	  {items.map((item) => {
		const stateLabel = STATE_LABELS[item.state];
		const tone = status[stateLabel.tone];
		return (
		  <View key={item.key} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
			<Text style={styles.cardIcon}>{item.icon}</Text>
			<View style={styles.cardText}>
			  <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title}</Text>
			  <Text style={[styles.cardDescription, { color: colors.textSecondary }]}>{item.description}</Text>
			  <Text
				style={[styles.chip, { color: tone.text, backgroundColor: tone.background, borderColor: tone.border }]}
			  >
				{stateLabel.label}
			  </Text>
			</View>
		  </View>
		);
	  })}

	  {hasDenied ? (
		<View style={[styles.notice, { backgroundColor: status.warning.background, borderLeftColor: status.warning.border }]}>
		  <Text style={[styles.noticeText, { color: status.warning.text }]}>
			⚠️ Sem essas permissões você não poderá tirar fotos ou escolher imagens. Os documentos continuam funcionando.
			Para permitir, toque em "Abrir configurações" e entre em "Permissões".
		  </Text>
		</View>
	  ) : null}

	  <View style={styles.footer}>
		{isAllGranted ? (
		  <AppButton label="Começar" icon="🚀" variant="success" onPress={onDone} />
		) : !hasRequested ? (
		  <>
			<AppButton label="Permitir acesso" icon="✅" disabled={isRequesting} onPress={handleRequest} />
			<AppButton label="Agora não" variant="ghost" disabled={isRequesting} onPress={onDone} />
		  </>
		) : (
		  <>
			{hasDenied ? (
			  <AppButton label="Abrir configurações" icon="⚙️" onPress={handleOpenSettings} />
			) : (
			  <AppButton label="Permitir acesso" icon="✅" disabled={isRequesting} onPress={handleRequest} />
			)}
			<AppButton label="Continuar mesmo assim" variant="neutral" onPress={onDone} />
		  </>
		)}
	  </View>
	</ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
	flexGrow: 1,
	justifyContent: 'center',
	padding: SPACING.xl,
	gap: SPACING.md,
  },
  header: {
	alignItems: 'center',
	gap: SPACING.sm,
	marginBottom: SPACING.md,
  },
  title: {
	fontSize: 26,
	fontWeight: '800',
	textAlign: 'center',
  },
  subtitle: {
	fontSize: 15,
	textAlign: 'center',
  },
  card: {
	flexDirection: 'row',
	gap: SPACING.md,
	padding: SPACING.md,
	borderRadius: RADIUS.lg,
	borderWidth: 1,
  },
  cardIcon: {
	fontSize: 28,
  },
  cardText: {
	flex: 1,
	gap: SPACING.xs,
  },
  cardTitle: {
	fontSize: 16,
	fontWeight: '700',
  },
  cardDescription: {
	fontSize: 14,
  },
  chip: {
	alignSelf: 'flex-start',
	marginTop: SPACING.xs,
	paddingHorizontal: SPACING.sm,
	paddingVertical: 2,
	borderRadius: RADIUS.pill,
	borderWidth: 1,
	fontSize: 12,
	fontWeight: '700',
	overflow: 'hidden',
  },
  notice: {
	padding: SPACING.md,
	borderRadius: RADIUS.md,
	borderLeftWidth: 4,
  },
  noticeText: {
	fontSize: 13,
	fontWeight: '600',
  },
  footer: {
	gap: SPACING.sm,
	marginTop: SPACING.md,
  },
});
